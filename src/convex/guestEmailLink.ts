/* P037.1 — PROTECTION D'UN INVITÉ PAR CHALLENGE E-MAIL TEMPORAIRE.

   POURQUOI CE MODULE EXISTE
   Dans `@convex-dev/auth` 0.0.96, le fournisseur `Email` crée une ligne
   `authAccounts` (et parfois un `users`) AVANT que le code soit vérifié
   (`createVerificationCode` → `upsertUserAndAccount`). Un invité pouvait
   donc réserver l'adresse d'un autre. P037.2 a supprimé ce fournisseur ;
   `email-otp` est désormais un `ConvexCredentials`.

   SÉQUENCE
   1. `requestEmailLink` (action) : session invitée exigée, adresse validée
      et disponibilité contrôlée SANS réserver, challenge temporaire créé,
      code aléatoire envoyé. Aucun `authAccounts`, aucun `users.email`,
      aucune session modifiée.
   2. `signIn("email-otp", { guestLinkCode })` → `authorize` : la session
      doit toujours être celle du même compte. Le hash du code est comparé
      côté serveur, l'adresse revérifiée. Ensuite seulement,
      `createAccount` (API serveur exportée par Convex Auth) crée
      l'identité e-mail attachée au `userId` de la session, puis
      `finalizeLink` écrit les champs du profil et consomme le challenge.
      `authorize` retourne le `userId` ; la bibliothèque crée la session
      finale pour ce même compte.

   GARANTIES
   - le code en clair n'est jamais stocké ni journalisé. Il arrive dans
     l'action de vérification (entrée client), mais aucune mutation ne le
     reçoit : seules l'empreinte et le sel entrent en base ;
   - l'empreinte est un HMAC-SHA256 avec un secret serveur et un sel
     aléatoire par challenge ;
   - expiration courte, nombre de tentatives borné, demande limitée ;
   - un challenge abandonné n'empêche jamais le propriétaire de l'adresse
     de l'utiliser : aucune identité n'a été créée ;
   - deux invités peuvent demander la même adresse ; `createAccount` est
     sérialisé et un seul rattachement réussit ;
   - un client ne choisit jamais le `userId` : il vient de la session.

   LIMITE DE TEST : la réception réelle d'un e-mail et le runtime Convex
   Auth complet ne sont pas exercés ici. Voir le rapport final.
*/

import { ConvexError, v } from "convex/values";
import { action, internalMutation, internalQuery } from "./_generated/server";
import type { ActionCtx, MutationCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import type { Doc, Id } from "./_generated/dataModel";
import { hasEmailAuthIdentity } from "../lib/accountIdentity";
import { isValidEmail, normalizeEmail } from "../lib/emailAddress";
import {
  EMAIL_OTP_PROVIDER,
  createVerifiedGuestEmailIdentity,
  isConvertibleGuest,
  isUnprovenEmailReservation,
  releaseUnprovenEmailIdentities,
} from "./emailIdentity";
import { sendOtpEmail } from "./auth/sendOtpEmail";
import {
  EMAIL_CODE_FORMAT,
  EMAIL_CODE_HEX_HASH,
  EMAIL_CODE_HEX_SALT,
  EMAIL_CODE_LENGTH,
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_MAX_REQUESTS_PER_WINDOW,
  EMAIL_CODE_MIN_REQUEST_INTERVAL_MS,
  EMAIL_CODE_REQUEST_WINDOW_MS,
  EMAIL_CODE_TTL_MS,
  emailCodeSecret,
  generateEmailCode,
  generateEmailCodeSalt,
  hashEmailCode,
  sameEmailCodeHash,
} from "./auth/emailCode";

/** 6 chiffres : assez court à recopier, assez long avec 5 essais max. */
export const CODE_LENGTH = EMAIL_CODE_LENGTH;
/** Durée de vie courte : le code ne sert qu'à cette liaison. */
export const CODE_TTL_MS = EMAIL_CODE_TTL_MS;
/** Cinq soumissions maximum, code correct compris. */
export const MAX_ATTEMPTS = EMAIL_CODE_MAX_ATTEMPTS;
/** Fenêtre glissante de limitation des demandes. */
export const REQUEST_WINDOW_MS = EMAIL_CODE_REQUEST_WINDOW_MS;
export const MIN_REQUEST_INTERVAL_MS = EMAIL_CODE_MIN_REQUEST_INTERVAL_MS;
export const MAX_REQUESTS_PER_WINDOW = EMAIL_CODE_MAX_REQUESTS_PER_WINDOW;

const HEX_HASH = EMAIL_CODE_HEX_HASH;
const HEX_SALT = EMAIL_CODE_HEX_SALT;
const CODE_FORMAT = EMAIL_CODE_FORMAT;

type Availability = "free" | "own" | "taken" | "ambiguous";

/** Alias historiques (P037.1) : mêmes primitives, un seul module partagé. */
export const generateCode = generateEmailCode;
export const generateSalt = generateEmailCodeSalt;
export const hashEmailLinkCode = hashEmailCode;
export const sameCodeHash = sameEmailCodeHash;

function linkSecret(): string {
  return emailCodeSecret("guest_email_link_not_configured");
}

async function sessionUserId(
  ctx: MutationCtx | QueryCtx,
): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("guest_protection_signed_out");
  return userId as Id<"users">;
}

/**
 * Session lue DANS une fonction Convex, pas dans l'action enrichie du
 * fournisseur. `ConvexCredentials.authorize` reçoit `{...ctx, auth: {...}}` ;
 * ce spread peut perdre les méthodes du prototype de `ctx.auth` selon le
 * runtime. `ctx.runQuery` propage l'identité de façon fiable et rend le
 * `userId` de la session invitée.
 */
export const getSessionUserId = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await sessionUserId(ctx);
  },
});

/**
 * La mutation interne reçoit le `userId` de l'action, mais ne lui fait
 * jamais confiance : la session courante doit être exactement ce compte.
 */
async function requireOwnSession(
  ctx: MutationCtx | QueryCtx,
  userId: Id<"users">,
): Promise<void> {
  const current = await sessionUserId(ctx);
  if (current !== userId) {
    throw new ConvexError("guest_protection_signed_out");
  }
}

async function userHasEmailAuthIdentity(
  ctx: MutationCtx,
  userId: Id<"users">,
): Promise<boolean> {
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
    .collect();
  return hasEmailAuthIdentity(accounts);
}

/**
 * Une identité `email-otp` existe déjà pour CE compte et CETTE adresse.
 * C'est l'état d'une liaison interrompue après `createAccount` mais avant
 * `finalizeLink` : le compte a prouvé l'adresse, il peut la finaliser.
 * L'identité n'appartient jamais à un autre compte.
 */
async function hasOwnEmailAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  email: string,
): Promise<boolean> {
  // TOUS les fournisseurs sont regardés : une identité héritée ou OAuth
  // portant la même adresse ne doit ni être ignorée ni appartenir à un
  // autre compte. Huit lignes est une borne fail-closed.
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("by_providerAccountId", (q) =>
      q.eq("providerAccountId", email),
    )
    .take(8);
  return (
    accounts.length > 0 &&
    accounts.length < 8 &&
    accounts.every((account) => account.userId === userId)
  );
}

/**
 * Disponibilité SANS réservation. `own` couvre une liaison partiellement
 * écrite : l'identité existe déjà pour CE compte, il faut finaliser.
 */
async function emailAvailability(
  ctx: MutationCtx,
  email: string,
  currentUserId: Id<"users">,
): Promise<Availability> {
  // TOUS les fournisseurs, pas seulement `email-otp` : une identité
  // héritée ou OAuth portant l'adresse est une propriété réelle.
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("by_providerAccountId", (q) =>
      q.eq("providerAccountId", email),
    )
    .take(8);
  // Une réservation `email-otp` SANS PREUVE (ancien fournisseur Email) ne
  // donne aucun droit : on l'ignore ici, la preuve la libérera. Les
  // identités vérifiées et les fournisseurs étrangers restent opposables.
  const relevant: typeof accounts = [];
  for (const account of accounts) {
    if (await isUnprovenEmailReservation(ctx, account, email)) continue;
    relevant.push(account);
  }
  if (relevant.length > 0) {
    const owners = new Set(relevant.map((account) => account.userId));
    // Plusieurs propriétaires, ou une liste anormalement longue : on ne
    // choisit pas, on refuse (fail-closed).
    if (owners.size > 1 || accounts.length === 8) return "ambiguous";
    return relevant[0].userId === currentUserId ? "own" : "taken";
  }

  // Donnée historique : l'adresse peut vivre dans `users` sans ligne
  // d'authentification. Seul un `emailVerificationTime` en fait une preuve.
  const owners = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .take(4);
  if (owners.length >= 4) return "ambiguous";
  const verified = owners.filter(
    (owner) => owner.emailVerificationTime !== undefined,
  );
  if (verified.length > 1) return "ambiguous";
  if (verified[0]) {
    return verified[0]._id === currentUserId ? "own" : "taken";
  }
  return "free";
}

async function findActiveChallenge(
  ctx: MutationCtx | QueryCtx,
  userId: Id<"users">,
): Promise<Doc<"guestEmailLinkChallenges"> | null> {
  const rows: Doc<"guestEmailLinkChallenges">[] = [];
  for (const status of ["pending", "verifying"] as const) {
    const row = await ctx.db
      .query("guestEmailLinkChallenges")
      .withIndex("by_user_status_created", (q) =>
        q.eq("userId", userId).eq("status", status),
      )
      .order("desc")
      .first();
    if (row) rows.push(row);
  }
  rows.sort((left, right) => right.createdAt - left.createdAt);
  return rows[0] ?? null;
}

async function findLatestConsumedChallenge(
  ctx: MutationCtx | QueryCtx,
  userId: Id<"users">,
): Promise<Doc<"guestEmailLinkChallenges"> | null> {
  return await ctx.db
    .query("guestEmailLinkChallenges")
    .withIndex("by_user_status_created", (q) =>
      q.eq("userId", userId).eq("status", "consumed"),
    )
    .order("desc")
    .first();
}

/**
 * État minimal lu par l'action de vérification. Le hash n'est PAS renvoyé :
 * l'action recalcule celui du code saisi et ne transmet que le résultat.
 */
export const getActiveChallenge = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireOwnSession(ctx, args.userId);
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("guest_protection_signed_out");

    const active = await findActiveChallenge(ctx, args.userId);
    if (active) {
      return {
        kind: "active" as const,
        challengeId: active._id,
        email: active.normalizedEmail,
        codeSalt: active.codeSalt,
      };
    }

    const consumed = await findLatestConsumedChallenge(ctx, args.userId);
    if (
      consumed &&
      user.email === consumed.normalizedEmail &&
      user.emailVerificationTime !== undefined
    ) {
      return {
        kind: "already_linked" as const,
        challengeId: consumed._id,
        email: consumed.normalizedEmail,
      };
    }
    return { kind: "none" as const };
  },
  returns: v.union(
    v.object({
      kind: v.literal("active"),
      challengeId: v.id("guestEmailLinkChallenges"),
      email: v.string(),
      codeSalt: v.string(),
    }),
    v.object({
      kind: v.literal("already_linked"),
      challengeId: v.id("guestEmailLinkChallenges"),
      email: v.string(),
    }),
    v.object({ kind: v.literal("none") }),
  ),
});

/**
 * Crée le challenge temporaire. L'action fournit l'empreinte et le sel,
 * jamais le code. Aucune identité n'est créée ou réservée ici.
 */
export const createChallenge = internalMutation({
  args: {
    userId: v.id("users"),
    email: v.string(),
    codeHash: v.string(),
    codeSalt: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOwnSession(ctx, args.userId);
    if (!HEX_HASH.test(args.codeHash) || !HEX_SALT.test(args.codeSalt)) {
      throw new ConvexError("guest_email_link_invalid_challenge");
    }

    const email = normalizeEmail(args.email);
    if (!isValidEmail(email) || email !== args.email) {
      throw new ConvexError("email_invalid");
    }
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("guest_protection_signed_out");
    // Un compte déjà converti n'a plus rien à protéger : aucune nouvelle
    // demande, aucun nouvel e-mail. Une liaison PARTIELLE (`isAnonymous`
    // encore vrai) reste finalisable.
    if (
      user.isAnonymous !== true &&
      user.email === email &&
      user.emailVerificationTime !== undefined
    ) {
      throw new ConvexError("guest_protection_not_guest");
    }

    // Une identité e-mail existante pour CE compte n'est tolérable que si
    // elle porte exactement l'adresse en cours de finalisation, ou si une
    // tentative précédente a créé l'identité sans finaliser.
    const ownEmailAccount = await hasOwnEmailAccount(ctx, args.userId, email);
    if (await userHasEmailAuthIdentity(ctx, args.userId)) {
      const sameEmail =
        user.email === email && user.emailVerificationTime !== undefined;
      if (!sameEmail && !ownEmailAccount) {
        throw new ConvexError("email_conversion_not_allowed");
      }
    }
    const partiallyLinked =
      (user.email === email && user.emailVerificationTime !== undefined) ||
      ownEmailAccount;
    if (!isConvertibleGuest(user) && !partiallyLinked) {
      throw new ConvexError("guest_protection_not_guest");
    }

    const availability = await emailAvailability(ctx, email, args.userId);
    if (availability === "taken") {
      throw new ConvexError("email_already_registered");
    }
    if (availability === "ambiguous") {
      throw new ConvexError("email_identity_ambiguous");
    }

    const now = Date.now();
    // Limitation des DEMANDES, pas des vérifications : une fenêtre
    // glissante compte aussi les challenges abandonnés ou remplacés.
    const recent = await ctx.db
      .query("guestEmailLinkChallenges")
      .withIndex("by_user_created", (q) =>
        q.eq("userId", args.userId).gte("createdAt", now - REQUEST_WINDOW_MS),
      )
      .take(MAX_REQUESTS_PER_WINDOW + 1);
    if (
      recent.some((row) => now - row.createdAt < MIN_REQUEST_INTERVAL_MS) ||
      recent.length >= MAX_REQUESTS_PER_WINDOW
    ) {
      throw new ConvexError("guest_email_link_rate_limited");
    }

    // Un seul challenge actif par compte. Les anciens ne sont jamais
    // consommés : ils ne peuvent plus servir.
    for (const status of ["pending", "verifying"] as const) {
      const rows = await ctx.db
        .query("guestEmailLinkChallenges")
        .withIndex("by_user_status_created", (q) =>
          q.eq("userId", args.userId).eq("status", status),
        )
        .collect();
      for (const row of rows) {
        await ctx.db.patch(row._id, { status: "superseded" });
      }
    }

    const expiresAt = now + CODE_TTL_MS;
    const challengeId = await ctx.db.insert("guestEmailLinkChallenges", {
      userId: args.userId,
      normalizedEmail: email,
      codeHash: args.codeHash,
      codeSalt: args.codeSalt,
      createdAt: now,
      expiresAt,
      attempts: 0,
      maxAttempts: MAX_ATTEMPTS,
      status: "pending",
    });
    return { challengeId, userId: args.userId, email, expiresAt };
  },
  returns: v.object({
    challengeId: v.id("guestEmailLinkChallenges"),
    userId: v.id("users"),
    email: v.string(),
    expiresAt: v.number(),
  }),
});

/** Échec d'envoi : le challenge ne doit pas rester utilisable. */
export const markSendFailed = internalMutation({
  args: {
    userId: v.id("users"),
    challengeId: v.id("guestEmailLinkChallenges"),
  },
  handler: async (ctx, args) => {
    await requireOwnSession(ctx, args.userId);
    const challenge = await ctx.db.get(args.challengeId);
    if (
      challenge &&
      challenge.userId === args.userId &&
      (challenge.status === "pending" || challenge.status === "verifying")
    ) {
      await ctx.db.patch(challenge._id, { status: "superseded" });
    }
    return null;
  },
  returns: v.null(),
});

/** Abandon d'une liaison après une erreur de création d'identité. */
export const abortVerification = internalMutation({
  args: {
    userId: v.id("users"),
    challengeId: v.id("guestEmailLinkChallenges"),
  },
  handler: async (ctx, args) => {
    await requireOwnSession(ctx, args.userId);
    const challenge = await ctx.db.get(args.challengeId);
    if (
      challenge &&
      challenge.userId === args.userId &&
      challenge.status === "verifying"
    ) {
      await ctx.db.patch(challenge._id, { status: "superseded" });
    }
    return null;
  },
  returns: v.null(),
});

const verifyFailureValidator = v.union(
  v.literal("no_challenge"),
  v.literal("expired"),
  v.literal("locked"),
  v.literal("invalid_code"),
  v.literal("email_already_registered"),
  v.literal("email_identity_ambiguous"),
  v.literal("email_conversion_not_allowed"),
);

/**
 * Vérifie l'empreinte, l'expiration, les tentatives et la disponibilité.
 * Ne consomme PAS le challenge : la consommation appartient à
 * `finalizeLink`, après création effective de l'identité.
 *
 * IMPORTANT : un échec est RETOURNÉ, jamais levé après une écriture. Un
 * `throw` dans une mutation Convex annule la transaction, donc la tentative
 * et le verrouillage seraient perdus. L'action traduit le motif en erreur
 * stable après le commit.
 */
export const verifyChallenge = internalMutation({
  args: {
    userId: v.id("users"),
    challengeId: v.id("guestEmailLinkChallenges"),
    codeHash: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOwnSession(ctx, args.userId);
    if (!HEX_HASH.test(args.codeHash)) {
      return { ok: false as const, reason: "invalid_code" as const };
    }
    const challenge = await ctx.db.get(args.challengeId);
    if (!challenge || challenge.userId !== args.userId) {
      return { ok: false as const, reason: "no_challenge" as const };
    }
    if (challenge.status === "consumed") {
      const user = await ctx.db.get(args.userId);
      if (user?.email === challenge.normalizedEmail) {
        return {
          ok: true as const,
          alreadyLinked: true as const,
          challengeId: challenge._id,
          email: challenge.normalizedEmail,
        };
      }
      return { ok: false as const, reason: "no_challenge" as const };
    }
    if (
      challenge.status !== "pending" &&
      challenge.status !== "verifying"
    ) {
      return { ok: false as const, reason: "no_challenge" as const };
    }

    const now = Date.now();
    if (now > challenge.expiresAt) {
      await ctx.db.patch(challenge._id, { status: "expired" });
      return { ok: false as const, reason: "expired" as const };
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      await ctx.db.patch(challenge._id, { status: "locked" });
      return { ok: false as const, reason: "locked" as const };
    }

    if (!sameCodeHash(challenge.codeHash, args.codeHash)) {
      const attempts = challenge.attempts + 1;
      const locked = attempts >= challenge.maxAttempts;
      await ctx.db.patch(challenge._id, {
        attempts,
        ...(locked ? { status: "locked" as const } : {}),
      });
      return { ok: false as const, reason: "invalid_code" as const };
    }

    const user = await ctx.db.get(args.userId);
    if (!user) return { ok: false as const, reason: "no_challenge" as const };
    const partiallyLinked =
      (user.email === challenge.normalizedEmail &&
        user.emailVerificationTime !== undefined) ||
      (await hasOwnEmailAccount(
        ctx,
        args.userId,
        challenge.normalizedEmail,
      ));
    if (!isConvertibleGuest(user) && !partiallyLinked) {
      return {
        ok: false as const,
        reason: "email_conversion_not_allowed" as const,
      };
    }

    // P037.2 : le code vient d'être prouvé. Les réservations `email-otp`
    // NON VÉRIFIÉES de l'ancien parcours (n'importe quel compte) ne sont
    // pas des preuves : elles sont libérées AVANT le contrôle de
    // disponibilité. Une identité prouvée n'est jamais touchée et reste
    // `taken` : B ne peut pas prendre le compte de A. Une identité d'un
    // autre fournisseur n'est pas supprimée (fail-closed).
    await releaseUnprovenEmailIdentities(ctx, challenge.normalizedEmail);

    const availability = await emailAvailability(
      ctx,
      challenge.normalizedEmail,
      args.userId,
    );
    if (availability === "taken") {
      await ctx.db.patch(challenge._id, { status: "superseded" });
      return {
        ok: false as const,
        reason: "email_already_registered" as const,
      };
    }
    if (availability === "ambiguous") {
      await ctx.db.patch(challenge._id, { status: "superseded" });
      return {
        ok: false as const,
        reason: "email_identity_ambiguous" as const,
      };
    }

    await ctx.db.patch(challenge._id, {
      attempts: challenge.attempts + 1,
      status: "verifying",
    });
    return {
      ok: true as const,
      alreadyLinked: false as const,
      challengeId: challenge._id,
      email: challenge.normalizedEmail,
    };
  },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      alreadyLinked: v.boolean(),
      challengeId: v.id("guestEmailLinkChallenges"),
      email: v.string(),
    }),
    v.object({ ok: v.literal(false), reason: verifyFailureValidator }),
  ),
});

/**
 * Consomme le challenge UNIQUEMENT après création de l'identité. Relit
 * l'identité et l'adresse dans la même transaction sérialisable.
 */
export const finalizeLink = internalMutation({
  args: {
    userId: v.id("users"),
    challengeId: v.id("guestEmailLinkChallenges"),
    email: v.string(),
    accountId: v.id("authAccounts"),
  },
  handler: async (ctx, args) => {
    await requireOwnSession(ctx, args.userId);
    const challenge = await ctx.db.get(args.challengeId);
    if (
      !challenge ||
      challenge.userId !== args.userId ||
      challenge.normalizedEmail !== args.email
    ) {
      throw new ConvexError("guest_email_link_no_challenge");
    }
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("guest_protection_signed_out");

    // Idempotence d'une double soumission : le résultat final est déjà là.
    if (
      challenge.status === "consumed" &&
      user.email === args.email &&
      user.emailVerificationTime !== undefined
    ) {
      return { ok: true as const, userId: user._id };
    }
    if (challenge.status !== "verifying") {
      throw new ConvexError("guest_email_link_no_challenge");
    }
    if (challenge.consumedAt !== undefined) {
      throw new ConvexError("guest_email_link_already_consumed");
    }

    const account = await ctx.db.get(args.accountId);
    if (
      !account ||
      account.userId !== args.userId ||
      account.provider !== EMAIL_OTP_PROVIDER ||
      account.providerAccountId !== args.email ||
      (account.emailVerified !== undefined &&
        account.emailVerified !== args.email)
    ) {
      throw new ConvexError("email_identity_mismatch");
    }
    const accounts = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q
          .eq("provider", EMAIL_OTP_PROVIDER)
          .eq("providerAccountId", args.email),
      )
      .take(2);
    if (accounts.length !== 1 || accounts[0]._id !== args.accountId) {
      throw new ConvexError("email_identity_mismatch");
    }
    if (accounts[0].userId !== args.userId) {
      throw new ConvexError("email_already_registered");
    }

    const owners = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.email))
      .take(2);
    if (owners.length > 1) {
      throw new ConvexError("email_identity_ambiguous");
    }
    if (owners[0] && owners[0]._id !== args.userId) {
      throw new ConvexError("email_already_registered");
    }

    const partiallyLinked =
      (user.email === args.email &&
        user.emailVerificationTime !== undefined) ||
      (await hasOwnEmailAccount(ctx, args.userId, args.email));
    if (!isConvertibleGuest(user) && !partiallyLinked) {
      throw new ConvexError("email_conversion_not_allowed");
    }

    // Un compte staff, test ou démo garde sa protection. Un invité
    // convertible n'a aucun de ces marqueurs.
    const keepsProtection =
      user.role !== undefined ||
      user.accountType === "test" ||
      user.accountType === "staff" ||
      user.isDemo === true;
    await ctx.db.patch(args.userId, {
      email: args.email,
      emailVerificationTime: Date.now(),
      isAnonymous: false,
      ...(keepsProtection ? {} : { accountType: "email" as const }),
      guestProtectionPrompt: undefined,
    });
    await ctx.db.patch(args.challengeId, {
      status: "consumed",
      consumedAt: Date.now(),
    });
    return { ok: true as const, userId: args.userId };
  },
  returns: v.object({
    ok: v.literal(true),
    userId: v.id("users"),
  }),
});

/* ── ACTIONS PUBLIQUES ──────────────────────────────────────────────── */

/**
 * Demande de code pour le compte de la session. Aucune réservation.
 * Le code est généré ici, haché ici, et n'entre jamais dans une fonction
 * Convex (les mutations ne reçoivent que l'empreinte et le sel).
 */
export const requestEmailLink = action({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new ConvexError("guest_protection_signed_out");
    const email = normalizeEmail(args.email);
    if (!isValidEmail(email)) throw new ConvexError("email_invalid");

    const code = generateCode();
    const salt = generateSalt();
    const secret = linkSecret();
    // Annotation explicite : sans elle, TypeScript déduit le type de cette
    // action depuis `internal`, qui dépend du type de cette même action.
    const prepared: {
      challengeId: Id<"guestEmailLinkChallenges">;
      userId: Id<"users">;
      email: string;
      expiresAt: number;
    } = await ctx.runMutation(internal.guestEmailLink.createChallenge, {
      userId: userId as Id<"users">,
      email,
      codeHash: hashEmailLinkCode(secret, salt, email, code),
      codeSalt: salt,
    });

    try {
      await sendOtpEmail({ email: prepared.email, token: code });
    } catch (error) {
      await ctx
        .runMutation(internal.guestEmailLink.markSendFailed, {
          userId: prepared.userId,
          challengeId: prepared.challengeId,
        })
        .catch(() => undefined);
      // Le message du fournisseur n'est jamais relayé : il peut contenir
      // des détails internes. Aucun code n'est journalisé.
      if (
        error instanceof ConvexError &&
        error.data === "guest_email_link_not_configured"
      ) {
        throw error;
      }
      throw new ConvexError("guest_email_link_send_failed");
    }

    return { ok: true as const, expiresAt: prepared.expiresAt };
  },
  returns: v.object({ ok: v.literal(true), expiresAt: v.number() }),
});

/**
 * Vérifie le code du challenge, puis crée l'identité e-mail vérifiée sur
 * le compte de la session. Appelée par le fournisseur `email-otp`
 * (`auth/emailOtp.ts`), dans `authorize` : c'est le contexte documenté de
 * `createAccount`. C'est la bibliothèque qui crée ensuite la session
 * finale, pour ce MÊME `userId`.
 *
 * Le `userId` n'est jamais fourni par le client : il vient de la session.
 * Un échec de `createAccount` ne change pas la session invitée ; le
 * challenge reste `verifying` et une nouvelle tentative avec le même code
 * peut aboutir (voir le rapport P037.2, section reprise).
 */
export async function linkGuestWithCode(
  ctx: ActionCtx,
  code: string,
): Promise<{ userId: Id<"users">; alreadyLinked: boolean }> {
  const userId = await ctx.runQuery(
    internal.guestEmailLink.getSessionUserId,
    {},
  );
  if (!CODE_FORMAT.test(code)) {
    throw new ConvexError("guest_email_link_invalid_code");
  }

  const challenge = await ctx.runQuery(
    internal.guestEmailLink.getActiveChallenge,
    { userId: userId as Id<"users"> },
  );
  if (challenge.kind === "none") {
    throw new ConvexError("guest_email_link_no_challenge");
  }
  if (challenge.kind === "already_linked") {
    return { userId: userId as Id<"users">, alreadyLinked: true };
  }

  const secret = linkSecret();
  const verified = await ctx.runMutation(
    internal.guestEmailLink.verifyChallenge,
    {
      userId: userId as Id<"users">,
      challengeId: challenge.challengeId,
      codeHash: hashEmailLinkCode(
        secret,
        challenge.codeSalt,
        challenge.email,
        code,
      ),
    },
  );
  if (!verified.ok) {
    const messages = {
      no_challenge: "guest_email_link_no_challenge",
      expired: "guest_email_link_expired",
      locked: "guest_email_link_locked",
      invalid_code: "guest_email_link_invalid_code",
      email_already_registered: "email_already_registered",
      email_identity_ambiguous: "email_identity_ambiguous",
      email_conversion_not_allowed: "email_conversion_not_allowed",
    } as const;
    throw new ConvexError(messages[verified.reason]);
  }
  if (verified.alreadyLinked) {
    return { userId: userId as Id<"users">, alreadyLinked: true };
  }

  let linked: { userId: Id<"users">; accountId: Id<"authAccounts"> };
  try {
    linked = await createVerifiedGuestEmailIdentity(ctx, {
      userId: userId as Id<"users">,
      email: verified.email,
    });
  } catch (error) {
    const permanent =
      error instanceof ConvexError &&
      (error.data === "email_already_registered" ||
        error.data === "email_conversion_not_allowed" ||
        error.data === "email_identity_mismatch");
    if (permanent) {
      // Conflit définitif : le challenge ne doit pas rester rejouable.
      await ctx
        .runMutation(internal.guestEmailLink.abortVerification, {
          userId: userId as Id<"users">,
          challengeId: verified.challengeId,
        })
        .catch(() => undefined);
      throw error;
    }
    // Panne transitoire (stockage, transaction) : aucune identité n'a été
    // créée. Le challenge reste `verifying` pour que le MÊME code puisse
    // être rejoué ; la session invitée n'est pas touchée. Un nouveau code
    // reste possible et remplace ce challenge.
    throw new ConvexError("guest_email_link_failed");
  }

  await ctx.runMutation(internal.guestEmailLink.finalizeLink, {
    userId: userId as Id<"users">,
    challengeId: verified.challengeId,
    email: verified.email,
    accountId: linked.accountId,
  });

  return { userId: linked.userId, alreadyLinked: false };
}
