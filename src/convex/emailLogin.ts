/* P037.2 — CONNEXION EMAIL CLASSIQUE SANS RÉSERVATION PRÉALABLE.
 *
 * LE DÉFAUT CORRIGÉ
 * Dans `@convex-dev/auth` 0.0.96, le fournisseur `Email` crée une ligne
 * `authAccounts` (et parfois un `users`) au moment de la DEMANDE de code,
 * dans `createVerificationCode`. Un attaquant pouvait donc saisir l'adresse
 * d'une autre personne, abandonner, et réserver cette adresse avant toute
 * preuve de possession. Le vrai propriétaire ne pouvait plus s'inscrire.
 *
 * LA VOIE SUPPORTÉE
 * Le fournisseur `email-otp` est devenu un `ConvexCredentials` (voir
 * `auth/emailOtp.ts`). Le client appelle :
 *   1. `requestEmailCode` (action publique) : adresse validée, challenge
 *      TEMPORAIRE créé, code envoyé. Aucun `users`, aucun `authAccounts`,
 *      aucune session.
 *   2. `signIn("email-otp", { email, code })` : Convex Auth appelle
 *      `authorize` ; le code est vérifié, PUIS le compte est résolu ou créé
 *      via `createAccount` (API documentée pour un `ConvexCredentials`).
 *      La bibliothèque crée la session finale.
 *
 * GARANTIES
 *   · une demande abandonnée ne crée aucune identité permanente ;
 *   · une identité `email-otp` NON VÉRIFIÉE de l'ancien parcours n'est
 *     jamais une preuve de propriété : elle est libérée quand le vrai
 *     propriétaire prouve l'adresse ;
 *   · un `users.email` non vérifié n'est jamais une preuve ; il est effacé
 *     quand l'adresse est prouvée, pour ne pas créer un doublon ambigu ;
 *   · le code en clair n'entre dans aucune mutation : l'action calcule les
 *     empreintes, la mutation ne reçoit que des hashes ;
 *   · expiration, tentatives bornées, demande limitée, consommation unique.
 *
 * LIMITE : aucun test ne remplace un vrai e-mail. Voir le rapport P037.2.
 */

import { ConvexError, v } from "convex/values";
import { action, internalMutation, internalQuery } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { createAccount, getAuthUserId } from "@convex-dev/auth/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  EMAIL_CODE_FORMAT,
  EMAIL_CODE_HEX_HASH,
  EMAIL_CODE_HEX_SALT,
  EMAIL_CODE_MAX_ACTIVE,
  EMAIL_CODE_MAX_REQUESTS_PER_WINDOW,
  EMAIL_CODE_MIN_REQUEST_INTERVAL_MS,
  EMAIL_CODE_REQUEST_WINDOW_MS,
  EMAIL_CODE_TTL_MS,
  EMAIL_CODE_MAX_ATTEMPTS,
  emailCodeSecret,
  generateEmailCode,
  generateEmailCodeSalt,
  hashEmailCode,
  sameEmailCodeHash,
} from "./auth/emailCode";
import { sendOtpEmail } from "./auth/sendOtpEmail";
import {
  EMAIL_OTP_PROVIDER,
  isConvertibleGuest,
  releaseUnprovenEmailIdentities,
} from "./emailIdentity";
import { isValidEmail, normalizeEmail } from "../lib/emailAddress";

type OwnerResolution =
  | {
      kind: "owner";
      userId: Id<"users">;
      hasEmailOtpAccount: boolean;
    }
  | { kind: "free" }
  | { kind: "ambiguous" };

/** Adresse normalisée ET valide, sinon `email_invalid`. */
function requireEmail(value: string): string {
  const email = normalizeEmail(value);
  if (!isValidEmail(email) || email !== value) {
    throw new ConvexError("email_invalid");
  }
  return email;
}

/** Crée le challenge temporaire. Aucune identité, aucun compte. */
export const createChallenge = internalMutation({
  args: {
    email: v.string(),
    codeHash: v.string(),
    codeSalt: v.string(),
  },
  handler: async (ctx, args) => {
    const email = requireEmail(args.email);
    if (
      !EMAIL_CODE_HEX_HASH.test(args.codeHash) ||
      !EMAIL_CODE_HEX_SALT.test(args.codeSalt)
    ) {
      throw new ConvexError("email_login_invalid_challenge");
    }

    const now = Date.now();
    // Limitation des DEMANDES, pas des vérifications : une fenêtre
    // glissante compte aussi les challenges abandonnés.
    const recent = await ctx.db
      .query("emailLoginChallenges")
      .withIndex("by_email_created", (q) =>
        q
          .eq("normalizedEmail", email)
          .gte("createdAt", now - EMAIL_CODE_REQUEST_WINDOW_MS),
      )
      .take(EMAIL_CODE_MAX_REQUESTS_PER_WINDOW + 1);
    if (
      recent.some(
        (row) => now - row.createdAt < EMAIL_CODE_MIN_REQUEST_INTERVAL_MS,
      ) ||
      recent.length >= EMAIL_CODE_MAX_REQUESTS_PER_WINDOW
    ) {
      throw new ConvexError("email_login_rate_limited");
    }

    // Rétention globale bornée : toute ligne plus vieille que la fenêtre
    // est expirée (TTL plus court) et ne peut plus servir. Ce balayage
    // supprime aussi les adresses à usage unique abandonnées, pas seulement
    // celles qui reviennent : la table ne garde pas une adresse pour
    // toujours. Petit lot pour rester sous les limites de transaction.
    const stale = await ctx.db
      .query("emailLoginChallenges")
      .withIndex("by_created", (q) =>
        q.lt("createdAt", now - EMAIL_CODE_REQUEST_WINDOW_MS),
      )
      .take(20);
    for (const row of stale) {
      await ctx.db.delete(row._id);
    }

    const expiresAt = now + EMAIL_CODE_TTL_MS;
    const challengeId = await ctx.db.insert("emailLoginChallenges", {
      normalizedEmail: email,
      codeHash: args.codeHash,
      codeSalt: args.codeSalt,
      createdAt: now,
      expiresAt,
      attempts: 0,
      maxAttempts: EMAIL_CODE_MAX_ATTEMPTS,
      status: "pending",
    });
    return { challengeId, email, expiresAt };
  },
});

/** Échec d'envoi : le challenge ne doit pas rester utilisable. */
export const markSendFailed = internalMutation({
  args: { challengeId: v.id("emailLoginChallenges") },
  handler: async (ctx, args) => {
    const challenge = await ctx.db.get(args.challengeId);
    if (challenge && challenge.status === "pending") {
      await ctx.db.patch(challenge._id, { status: "superseded" });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * Sels des challenges encore utiles. L'action en a besoin pour calculer
 * une empreinte PAR CHALLENGE sans que le code en clair n'entre dans une
 * mutation. Aucune empreinte n'est renvoyée au client.
 */
export const getActiveChallenges = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = requireEmail(args.email);
    const rows = await ctx.db
      .query("emailLoginChallenges")
      .withIndex("by_email_created", (q) => q.eq("normalizedEmail", email))
      .order("desc")
      .take(EMAIL_CODE_MAX_ACTIVE + 1);
    return rows
      .filter((row) => row.status === "pending")
      .slice(0, EMAIL_CODE_MAX_ACTIVE)
      .map((row) => ({ challengeId: row._id, codeSalt: row.codeSalt }));
  },
});

const verifyFailureValidator = v.union(
  v.literal("no_challenge"),
  v.literal("expired"),
  v.literal("locked"),
  v.literal("invalid_code"),
);

/**
 * Vérifie une empreinte parmi les challenges actifs de l'adresse. Consomme
 * le challenge dans la MÊME transaction que la libération des réservations
 * non prouvées. Un échec est RETOURNÉ, jamais levé après écriture : un
 * `throw` annulerait la tentative.
 */
export const verifyCode = internalMutation({
  args: {
    email: v.string(),
    codeHashes: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const email = requireEmail(args.email);
    if (
      args.codeHashes.length < 1 ||
      args.codeHashes.length > EMAIL_CODE_MAX_ACTIVE ||
      args.codeHashes.some((hash) => !EMAIL_CODE_HEX_HASH.test(hash))
    ) {
      return { ok: false as const, reason: "invalid_code" as const };
    }

    const now = Date.now();
    const rows = await ctx.db
      .query("emailLoginChallenges")
      .withIndex("by_email_created", (q) => q.eq("normalizedEmail", email))
      .order("desc")
      .take(EMAIL_CODE_MAX_ACTIVE + 1);

    const active: Doc<"emailLoginChallenges">[] = [];
    let expired = false;
    for (const row of rows) {
      if (row.status !== "pending") continue;
      if (now > row.expiresAt) {
        await ctx.db.patch(row._id, { status: "expired" });
        expired = true;
        continue;
      }
      if (row.attempts >= row.maxAttempts) {
        await ctx.db.patch(row._id, { status: "locked" });
        continue;
      }
      active.push(row);
    }
    if (active.length === 0) {
      return {
        ok: false as const,
        reason: expired ? ("expired" as const) : ("no_challenge" as const),
      };
    }

    const match = active.find((row) =>
      args.codeHashes.some((hash) => sameEmailCodeHash(row.codeHash, hash)),
    );
    if (!match) {
      // Une tentative ratée ne consomme rien. Elle compte sur le challenge
      // le plus récent : les codes plus anciens restent utilisables.
      const newest = active[0];
      const attempts = newest.attempts + 1;
      const locked = attempts >= newest.maxAttempts;
      await ctx.db.patch(newest._id, {
        attempts,
        ...(locked ? { status: "locked" as const } : {}),
      });
      return { ok: false as const, reason: "invalid_code" as const };
    }

    const attempts = match.attempts + 1;
    if (attempts > match.maxAttempts) {
      await ctx.db.patch(match._id, { status: "locked" });
      return { ok: false as const, reason: "locked" as const };
    }
    await ctx.db.patch(match._id, {
      attempts,
      status: "consumed",
      consumedAt: now,
    });

    // Preuve acquise : les réservations de l'ancien parcours, qui n'ont
    // jamais prouvé l'adresse, sont libérées dans la même transaction.
    await releaseUnprovenEmailIdentities(ctx, email);

    return { ok: true as const, email };
  },
  returns: v.union(
    v.object({ ok: v.literal(true), email: v.string() }),
    v.object({ ok: v.literal(false), reason: verifyFailureValidator }),
  ),
});

/**
 * Propriétaire LÉGITIME de l'adresse, ou `free`. Aucune identité non
 * vérifiée n'est acceptée comme preuve. Plusieurs propriétaires prouvés,
 * ou une identité incohérente, donnent `ambiguous` (fail-closed).
 */
export const resolveOwner = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, args): Promise<OwnerResolution> => {
    const email = requireEmail(args.email);
    const accounts = await ctx.db
      .query("authAccounts")
      .withIndex("by_providerAccountId", (q) =>
        q.eq("providerAccountId", email),
      )
      .take(8);
    if (accounts.length === 8) return { kind: "ambiguous" };

    let ownerId: Id<"users"> | null = null;
    let hasEmailOtpAccount = false;
    for (const account of accounts) {
      const owner = await ctx.db.get(account.userId);
      if (!owner) return { kind: "ambiguous" };
      const proven =
        account.emailVerified === email ||
        (owner.email === email &&
          owner.emailVerificationTime !== undefined);
      if (!proven) {
        // Une réservation `email-otp` non prouvée aurait dû être libérée
        // par `verifyCode`. Une identité d'un autre fournisseur n'est pas
        // supprimée ici : dans les deux cas, on ne choisit pas.
        return { kind: "ambiguous" };
      }
      if (ownerId !== null && ownerId !== owner._id) {
        return { kind: "ambiguous" };
      }
      ownerId = owner._id;
      if (account.provider === EMAIL_OTP_PROVIDER) hasEmailOtpAccount = true;
    }
    if (ownerId !== null) {
      return { kind: "owner", userId: ownerId, hasEmailOtpAccount };
    }

    // Donnée historique : un compte e-mail VÉRIFIÉ sans ligne
    // d'authentification. La preuve de vérification est dans `users`.
    const owners = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", email))
      .take(4);
    if (owners.length >= 4) return { kind: "ambiguous" };
    const verified = owners.filter(
      (user) => user.emailVerificationTime !== undefined,
    );
    if (verified.length > 1) return { kind: "ambiguous" };
    if (verified.length === 1) {
      return {
        kind: "owner",
        userId: verified[0]._id,
        hasEmailOtpAccount: false,
      };
    }
    return { kind: "free" };
  },
});

/**
 * Session lue DANS une fonction Convex, pas dans l'action enrichie du
 * fournisseur : `authorize` reçoit `{...ctx, auth: {...ctx.auth, config}}`,
 * et ce spread peut perdre les méthodes du prototype de `ctx.auth` selon
 * le runtime. `ctx.runQuery` propage l'identité de façon fiable.
 */
export const getSessionUserId = internalQuery({
  args: {},
  handler: async (ctx) => {
    // `getAuthUserId` fait exactement la lecture du sujet, sans dupliquer
    // le format interne de la bibliothèque.
    return await getAuthUserId(ctx);
  },
});

/** Marqueurs de session lus avant une connexion classique. */
export const sessionUserFlags = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    return {
      isConvertibleGuest: user !== null && isConvertibleGuest(user),
    };
  },
});

/**
 * Normalise le document APRÈS la preuve (adresse, vérification, fin de
 * l'état invité). Idempotent : une reprise le rejoue sans effet de bord.
 * Ne dégrade jamais un rôle, un compte staff, test ou démo.
 */
export const finalizeEmailLogin = internalMutation({
  args: {
    userId: v.id("users"),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const email = requireEmail(args.email);
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("email_login_session_missing");

    const accounts = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) =>
        q.eq("userId", args.userId).eq("provider", EMAIL_OTP_PROVIDER),
      )
      .collect();
    const accountProves = accounts.some(
      (account) =>
        account.providerAccountId === email &&
        account.emailVerified === email,
    );
    const userProves =
      user.email === email && user.emailVerificationTime !== undefined;
    if (!accountProves && !userProves) {
      throw new ConvexError("email_identity_mismatch");
    }
    if (
      user.email !== undefined &&
      user.email !== email &&
      user.emailVerificationTime !== undefined
    ) {
      throw new ConvexError("email_identity_ambiguous");
    }

    const keepsProtection =
      user.role !== undefined ||
      user.accountType === "test" ||
      user.accountType === "staff" ||
      user.isDemo === true;
    await ctx.db.patch(user._id, {
      email,
      emailVerificationTime: user.emailVerificationTime ?? Date.now(),
      isAnonymous: false,
      ...(keepsProtection ? {} : { accountType: "email" as const }),
      guestProtectionPrompt: undefined,
    });
    return { ok: true as const, userId: user._id };
  },
});

/**
 * DEMANDE de code : aucune identité, aucun utilisateur, aucune session.
 * Le code est généré et haché ici ; la mutation ne reçoit que le hash.
 */
export const requestEmailCode = action({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    if (!isValidEmail(email)) throw new ConvexError("email_invalid");

    const code = generateEmailCode();
    const salt = generateEmailCodeSalt();
    const secret = emailCodeSecret("email_login_not_configured");
    const prepared: {
      challengeId: Id<"emailLoginChallenges">;
      email: string;
      expiresAt: number;
    } = await ctx.runMutation(internal.emailLogin.createChallenge, {
      email,
      codeHash: hashEmailCode(secret, salt, email, code),
      codeSalt: salt,
    });

    try {
      await sendOtpEmail({ email: prepared.email, token: code });
    } catch (error) {
      await ctx
        .runMutation(internal.emailLogin.markSendFailed, {
          challengeId: prepared.challengeId,
        })
        .catch(() => undefined);
      if (
        error instanceof ConvexError &&
        error.data === "email_login_not_configured"
      ) {
        throw error;
      }
      // Jamais le message du fournisseur : il peut contenir des détails
      // internes. Aucun code n'est journalisé.
      throw new ConvexError("email_login_send_failed");
    }

    return { ok: true as const, expiresAt: prepared.expiresAt };
  },
  returns: v.object({ ok: v.literal(true), expiresAt: v.number() }),
});

/**
 * Vérification + résolution + création d'identité, appelée par le
 * fournisseur `ConvexCredentials` AVANT la création de la session.
 * Le `userId` cible n'est jamais fourni par le client.
 */
export async function signInWithEmailCode(
  ctx: ActionCtx,
  rawEmail: string,
  rawCode: string,
): Promise<{ userId: Id<"users"> }> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email) || email !== rawEmail) {
    throw new ConvexError("email_invalid");
  }
  if (!EMAIL_CODE_FORMAT.test(rawCode)) {
    throw new ConvexError("email_login_invalid_code");
  }

  // Une session invitée ne se convertit jamais ici : la progression serait
  // abandonnée et deux parcours de conversion coexisteraient. Le parcours
  // dédié (P037.1) conserve le même `userId`.
  const currentUserId: Id<"users"> | null = await ctx.runQuery(
    internal.emailLogin.getSessionUserId,
    {},
  );
  if (currentUserId !== null) {
    const flags = await ctx.runQuery(internal.emailLogin.sessionUserFlags, {
      userId: currentUserId,
    });
    if (flags.isConvertibleGuest) {
      throw new ConvexError("email_conversion_not_allowed");
    }
  }

  const active: Array<{ challengeId: Id<"emailLoginChallenges">; codeSalt: string }> =
    await ctx.runQuery(internal.emailLogin.getActiveChallenges, { email });
  if (active.length === 0) {
    throw new ConvexError("email_login_no_challenge");
  }

  const secret = emailCodeSecret("email_login_not_configured");
  const codeHashes = active.map((challenge) =>
    hashEmailCode(secret, challenge.codeSalt, email, rawCode),
  );
  const verified: { ok: true; email: string } | { ok: false; reason: string } =
    await ctx.runMutation(internal.emailLogin.verifyCode, {
      email,
      codeHashes,
    });
  if (!verified.ok) {
    const messages = {
      no_challenge: "email_login_no_challenge",
      expired: "email_login_expired",
      locked: "email_login_locked",
      invalid_code: "email_login_invalid_code",
    } as const;
    throw new ConvexError(
      messages[verified.reason as keyof typeof messages] ??
        "email_login_invalid_code",
    );
  }

  const target: OwnerResolution = await ctx.runQuery(
    internal.emailLogin.resolveOwner,
    { email },
  );
  if (target.kind === "ambiguous") {
    throw new ConvexError("email_identity_ambiguous");
  }

  let userId: Id<"users">;
  if (target.kind === "owner") {
    userId = target.userId;
    if (!target.hasEmailOtpAccount) {
      // Compte e-mail historique sans identité d'authentification : la
      // preuve vient d'être faite. `createAccount` attache l'identité au
      // compte VÉRIFIÉ, jamais à un autre.
      const linked = await createAccount(ctx, {
        provider: EMAIL_OTP_PROVIDER,
        account: { id: email },
        profile: {
          email,
          emailVerified: true,
          attachToUserId: target.userId,
        } as never,
        shouldLinkViaEmail: false,
        shouldLinkViaPhone: false,
      });
      if (linked.user._id !== target.userId) {
        throw new ConvexError("email_identity_mismatch");
      }
      userId = target.userId;
    }
  } else {
    // Adresse libre : le compte est créé APRÈS la preuve, avec l'API
    // documentée de Convex Auth. Aucun utilisateur n'a été créé à la
    // demande de code.
    const linked = await createAccount(ctx, {
      provider: EMAIL_OTP_PROVIDER,
      account: { id: email },
      profile: { email, emailVerified: true, emailLogin: true } as never,
      shouldLinkViaEmail: false,
      shouldLinkViaPhone: false,
    });
    if (
      linked.account.provider !== EMAIL_OTP_PROVIDER ||
      linked.account.providerAccountId !== email ||
      linked.account.userId !== linked.user._id
    ) {
      throw new ConvexError("email_identity_mismatch");
    }
    if (
      linked.user.email !== email ||
      linked.user.emailVerificationTime === undefined
    ) {
      // Course avec un autre parcours : le compte existant ne prouve pas
      // cette adresse. On ne connecte personne.
      throw new ConvexError("email_identity_mismatch");
    }
    userId = linked.user._id;
  }

  await ctx.runMutation(internal.emailLogin.finalizeEmailLogin, {
    userId,
    email,
  });
  return { userId };
}

/* Le fournisseur `email-otp` ne vit plus dans cette table :
   `auth/emailOtp.ts` branche `signInWithEmailCode` dans `authorize`. */
