/* LIAISON D'IDENTITÉ E-MAIL — décision du callback Convex Auth.

   P037.2 REMPLACE LE FOURNISSEUR EMAIL
   Dans `@convex-dev/auth` 0.0.96, le fournisseur `Email` crée
   `authAccounts` AVANT la validation du code. P037.2 l'a retiré de la
   configuration : `email-otp` est un `ConvexCredentials` dont
   `authorize` vérifie d'abord le challenge. Ce module est le callback
   `createOrUpdateUser` et porte les trois marqueurs SERVEUR :
   `linkExistingGuest` (liaison invité), `emailLogin` (inscription
   classique après preuve), `attachToUserId` (rattachement à un compte
   e-mail déjà vérifié). Aucun client ne peut les poser : `createAccount`
   n'est appelé que depuis `authorize`.

   POURQUOI UN CALLBACK PERSONNALISÉ
   `@convex-dev/auth` 0.0.96 ne transforme PAS un compte anonyme en compte
   e-mail : son `createOrUpdateUser` par défaut ignore la session courante et
   crée un NOUVEL utilisateur pour l'adresse (voir
   `node_modules/@convex-dev/auth/src/server/implementation/users.ts`). Le
   `userId` changerait et toute la progression serait perdue.

   RÈGLE DE LA LIAISON VÉRIFIÉE
   `createVerifiedGuestEmailIdentity` appelle l'API serveur exportée
   `createAccount` APRÈS la vérification du challenge. Le callback reçoit
   `linkExistingGuest: true`, lit le compte de la session et le rend :
   `upsertUserAndAccount` attache `authAccounts` à ce même `userId`.
   Aucun second utilisateur, aucune session pour un autre compte.

   SÉCURITÉ
   - Le challenge invité n'écrit ni adresse ni compte d'authentification.
   - Une adresse déjà liée à un AUTRE compte PROUVÉ échoue avec
     `email_already_registered` : aucun écrasement, aucune fusion, la
     session invitée reste intacte.
   - Une ligne `email-otp` SANS `emailVerified` (ancien fournisseur Email)
     n'est pas une preuve : elle est ignorée pour la disponibilité et
     supprimée quand l'adresse est prouvée par son propriétaire.
   - Un compte non invité (e-mail, staff, test, démo, rôle) ne peut pas
     servir de cible de conversion.
   - Une répétition (double soumission) revérifie l'état frais et reste
     idempotente : même `userId`, aucun doublon de compte.

   DEPUIS P037.2 : `createAccount` est appelé depuis `authorize` du
   `ConvexCredentials` `email-otp` (`auth/emailOtp.ts`), le contexte
   recommandé par sa JSDoc. Le callback reste branché dans `auth.ts`
   (avertissement « lecture seule ») ; aucune autre ligne n'est touchée. */

import { ConvexError } from "convex/values";
import { createAccount, getAuthUserId } from "@convex-dev/auth/server";
import type { ActionCtx, MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { hasEmailIdentity } from "./accountClassification";
import { isValidEmail, normalizeEmail } from "../lib/emailAddress";

/** Identifiant réel du fournisseur dans `authAccounts.provider`. */
export const EMAIL_OTP_PROVIDER = "email-otp";

export type AuthUserResolutionArgs = {
  existingUserId: Id<"users"> | null;
  type: "oauth" | "credentials" | "email" | "phone" | "verification";
  providerId: string;
  profile: Record<string, unknown> & {
    email?: unknown;
    emailVerified?: unknown;
    /**
     * Marqueur SERVEUR de la liaison vérifiée P037.1. Il n'est posé que
     * par `createVerifiedGuestEmailIdentity`, jamais par un client.
     */
    linkExistingGuest?: unknown;
    /**
     * Marqueur SERVEUR de l'inscription e-mail classique P037.2 : le code
     * vient d'être prouvé, le compte est créé APRÈS la preuve.
     */
    emailLogin?: unknown;
    /**
     * Marqueur SERVEUR de rattachement d'une identité à un compte e-mail
     * VÉRIFIÉ qui n'a pas encore de ligne `authAccounts`.
     */
    attachToUserId?: unknown;
  };
};

type DecisionArgs = AuthUserResolutionArgs & {
  /** Session courante, lue par l'appelant (`getAuthUserId`). */
  currentUserId: Id<"users"> | null;
};

/** Profil recopié comme le fait le callback par défaut, sans les drapeaux. */
function profileForUser(profile: Record<string, unknown>): Record<string, unknown> {
  const { emailVerified, phoneVerified, ...rest } = profile;
  const fields: Record<string, unknown> = { ...rest };
  if (emailVerified === true) fields.emailVerificationTime = Date.now();
  if (phoneVerified === true) fields.phoneVerificationTime = Date.now();
  return fields;
}

/** Un invité réel, convertible : anonyme, sans e-mail, sans rôle, sans marqueur. */
export function isConvertibleGuest(user: Doc<"users">): boolean {
  return (
    user.isAnonymous === true &&
    user.isDemo !== true &&
    user.role === undefined &&
    !hasEmailIdentity(user) &&
    user.accountType !== "demo" &&
    user.accountType !== "test" &&
    user.accountType !== "staff" &&
    user.accountType !== "email"
  );
}

/**
 * Champs écrits au moment où le code est VÉRIFIÉ. Le type `email` n'écrase
 * jamais un rôle, un compte de test ou un compte artificiel : ces comptes
 * gardent leur protection. L'état d'invitation est effacé : plus aucune
 * invitation ne s'affichera pour ce compte.
 */
function verifiedEmailPatch(user: Doc<"users">, email: string) {
  const keepsProtection =
    user.role !== undefined ||
    user.accountType === "test" ||
    user.accountType === "staff" ||
    user.isDemo === true;
  return {
    email,
    emailVerificationTime: Date.now(),
    isAnonymous: false,
    ...(keepsProtection ? {} : { accountType: "email" as const }),
    guestProtectionPrompt: undefined,
  };
}

/**
 * Propriétaire VÉRIFIÉ d'une adresse, s'il est unique.
 *
 * P037.2 : un `users.email` non vérifié n'est jamais une preuve de
 * propriété. Il ne doit donc jamais déterminer le compte d'une connexion.
 */
async function findEmailOwner(
  ctx: MutationCtx,
  email: string,
): Promise<Doc<"users"> | null> {
  const rows = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .take(4);
  // Une liste anormalement longue ne prouve pas une adresse unique : on ne
  // devine pas, on refuse (fail-closed).
  if (rows.length >= 4) throw new ConvexError("email_identity_ambiguous");
  const owners = rows.filter(
    (user) => user.emailVerificationTime !== undefined,
  );
  if (owners.length > 1) {
    // Deux documents pour la même adresse : fail-closed, on ne choisit pas.
    throw new ConvexError("email_identity_ambiguous");
  }
  return owners[0] ?? null;
}

/**
 * Réservation `email-otp` SANS PREUVE de l'ancien fournisseur Email.
 *
 * Elle ne donne aucun accès et ne doit pas bloquer la personne qui prouve
 * l'adresse : les contrôles de disponibilité la traitent comme absente,
 * puis `releaseUnprovenEmailIdentities` la supprime après la preuve.
 * Tout le reste (identité vérifiée, fournisseur étranger, propriétaire
 * ayant vérifié une AUTRE adresse, donnée incohérente) n'est PAS ignoré :
 * on reste fail-closed.
 */
export async function isUnprovenEmailReservation(
  ctx: MutationCtx | QueryCtx,
  account: Doc<"authAccounts">,
  email: string,
): Promise<boolean> {
  if (account.provider !== EMAIL_OTP_PROVIDER) return false;
  if (account.emailVerified === email) return false;
  if (account.emailVerified !== undefined) return false;
  const owner = await ctx.db.get(account.userId);
  if (owner === null) return true;
  // Un propriétaire qui a vérifié une adresse (la même ou une autre) est
  // une propriété réelle : on ne l'ignore pas.
  return owner.emailVerificationTime === undefined;
}

/**
 * Libère les réservations non prouvées de l'ANCIEN parcours Email.
 *
 * Une ligne `authAccounts` `email-otp` sans `emailVerified` a été créée
 * AVANT la validation du code. Elle ne prouve rien et n'ouvre aucune
 * session. En revanche, elle bloque `createAccount` pour le vrai
 * propriétaire, puisque la bibliothèque renvoie le compte existant.
 *
 * Une identité PROUVÉE n'est jamais touchée :
 *   · `authAccounts.emailVerified === email`, ou
 *   · `users.email === email && users.emailVerificationTime` défini.
 * Une identité d'un AUTRE fournisseur, ou une identité incohérente, n'est
 * jamais supprimée : la résolution échoue en `ambiguous` (fail-closed).
 *
 * Appelée UNIQUEMENT après une preuve de code (parcours `/auth` ou
 * conversion invitée). Aucune suppression ne peut être déclenchée par une
 * simple demande.
 */
export async function releaseUnprovenEmailIdentities(
  ctx: MutationCtx,
  email: string,
): Promise<void> {
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("by_providerAccountId", (q) =>
      q.eq("providerAccountId", email),
    )
    .take(8);
  if (accounts.length === 8) {
    throw new ConvexError("email_identity_ambiguous");
  }

  for (const account of accounts) {
    if (account.provider !== EMAIL_OTP_PROVIDER) continue;
    if (account.emailVerified === email) continue;
    if (account.emailVerified !== undefined) continue;
    const owner = await ctx.db.get(account.userId);
    if (owner === null) {
      await ctx.db.delete(account._id);
      continue;
    }
    const ownerProvesEmail =
      owner.email === email && owner.emailVerificationTime !== undefined;
    if (ownerProvesEmail) continue;
    if (owner.emailVerificationTime !== undefined) {
      // L'utilisateur a prouvé une AUTRE adresse : incohérence, fail-closed.
      throw new ConvexError("email_identity_ambiguous");
    }
    await ctx.db.delete(account._id);
  }

  // Un `users.email` non vérifié est une donnée historique sans preuve. Il
  // n'appartient à personne et ferait un doublon ambigu avec le vrai
  // propriétaire. On l'efface ; le document et ses données restent intacts.
  const owners = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", email))
    .take(4);
  for (const user of owners) {
    if (user.emailVerificationTime !== undefined) continue;
    await ctx.db.patch(user._id, { email: undefined });
  }
}

/**
 * Décision PURE vis-à-vis de la session : reçoit `currentUserId` au lieu de
 * le lire, pour être testable sur une base `convex-test` isolée.
 */
export async function decideEmailIdentity(
  ctx: MutationCtx,
  args: DecisionArgs,
): Promise<Id<"users">> {
  const isEmailOtpCredentials =
    args.type === "credentials" && args.providerId === EMAIL_OTP_PROVIDER;

  // ── P037.2 : inscription e-mail APRÈS preuve du code ──
  if (isEmailOtpCredentials && args.profile.emailLogin === true) {
    const email =
      typeof args.profile.email === "string"
        ? normalizeEmail(args.profile.email)
        : "";
    if (!isValidEmail(email)) throw new ConvexError("email_invalid");
    // Une session invitée ne se convertit pas par ce parcours : elle a son
    // propre challenge, qui conserve le `userId` et la progression.
    if (args.currentUserId !== null) {
      const current = await ctx.db.get(args.currentUserId);
      if (!current || isConvertibleGuest(current)) {
        throw new ConvexError("email_conversion_not_allowed");
      }
    }
    // Course avec un autre parcours : le compte prouvé déjà créé gagne.
    const owner = await findEmailOwner(ctx, email);
    if (owner !== null) return owner._id;
    return await ctx.db.insert("users", {
      email,
      emailVerificationTime: Date.now(),
      isAnonymous: false,
      accountType: "email",
    });
  }

  // ── P037.2 : rattacher une identité à un compte e-mail déjà vérifié ──
  if (
    isEmailOtpCredentials &&
    typeof args.profile.attachToUserId === "string"
  ) {
    const email =
      typeof args.profile.email === "string"
        ? normalizeEmail(args.profile.email)
        : "";
    if (!isValidEmail(email)) throw new ConvexError("email_invalid");
    const target = await ctx.db.get(
      args.profile.attachToUserId as Id<"users">,
    );
    if (
      !target ||
      target.email !== email ||
      target.emailVerificationTime === undefined
    ) {
      throw new ConvexError("email_identity_mismatch");
    }
    if (args.currentUserId !== null) {
      const current = await ctx.db.get(args.currentUserId);
      if (!current || isConvertibleGuest(current)) {
        throw new ConvexError("email_conversion_not_allowed");
      }
    }
    return target._id;
  }

  const isVerifiedGuestLink =
    isEmailOtpCredentials && args.profile.linkExistingGuest === true;

  if (isVerifiedGuestLink) {
    // Le code a déjà été vérifié par `guestEmailLink.prepareVerification`.
    // Ici on ne fait que rendre le compte de la SESSION à l'API
    // `createAccount`, qui attachera l'identité d'authentification.
    const linkEmail =
      typeof args.profile.email === "string"
        ? normalizeEmail(args.profile.email)
        : "";
    if (!isValidEmail(linkEmail)) throw new ConvexError("email_invalid");
    if (args.currentUserId === null) {
      throw new ConvexError("email_conversion_not_allowed");
    }
    const current = await ctx.db.get(args.currentUserId);
    if (!current) throw new ConvexError("email_conversion_not_allowed");
    // `users.email` peut déjà porter l'adresse si une tentative précédente
    // a créé l'identité mais n'a pas finalisé : même compte, même adresse.
    const partiallyLinked =
      current.email === linkEmail &&
      current.emailVerificationTime !== undefined;
    if (!isConvertibleGuest(current) && !partiallyLinked) {
      throw new ConvexError("email_conversion_not_allowed");
    }
    return current._id;
  }

  const isEmailFlow =
    args.providerId === EMAIL_OTP_PROVIDER &&
    (args.type === "email" || args.type === "verification");

  // Fournisseur anonyme (ou tout autre fournisseur non e-mail) : on
  // reproduit exactement le comportement par défaut.
  if (!isEmailFlow) {
    const fields = profileForUser(args.profile);
    if (args.existingUserId !== null) {
      await ctx.db.patch(args.existingUserId, fields);
      return args.existingUserId;
    }
    return await ctx.db.insert("users", fields);
  }

  const email =
    typeof args.profile.email === "string"
      ? normalizeEmail(args.profile.email)
      : "";
  if (!isValidEmail(email)) {
    throw new ConvexError("email_invalid");
  }
  const verified = args.profile.emailVerified === true;

  // ── 1. L'adresse possède déjà un compte d'authentification ──
  if (args.existingUserId !== null) {
    const target = await ctx.db.get(args.existingUserId);
    if (!target) throw new ConvexError("email_account_missing");
    // Une session invitée ne bascule JAMAIS silencieusement vers un autre
    // compte : c'est le cas « adresse déjà utilisée ».
    if (args.currentUserId !== null && args.currentUserId !== args.existingUserId) {
      throw new ConvexError("email_already_registered");
    }
    if (hasEmailIdentity(target) && target.email !== undefined) {
      const targetEmail = normalizeEmail(target.email);
      if (targetEmail !== email) {
        throw new ConvexError("email_already_registered");
      }
    }
    if (verified) {
      await ctx.db.patch(target._id, verifiedEmailPatch(target, email));
    }
    return target._id;
  }

  // ── 2. Aucun compte d'authentification : une session est-elle ouverte ? ──
  if (args.currentUserId !== null) {
    const current = await ctx.db.get(args.currentUserId);
    if (!current) throw new ConvexError("email_conversion_not_allowed");
    if (!isConvertibleGuest(current)) {
      // Compte déjà protégé, staff, test, démo ou e-mail : pas de conversion.
      throw new ConvexError("email_conversion_not_allowed");
    }
    // Une adresse peut exister dans `users` sans `authAccounts` (données
    // historiques). Elle appartient à quelqu'un d'autre : on refuse.
    const owner = await findEmailOwner(ctx, email);
    if (owner !== null && owner._id !== current._id) {
      throw new ConvexError("email_already_registered");
    }
    // À la DEMANDE de code, l'adresse n'est PAS écrite : elle ne deviendra
    // une identité permanente qu'après vérification.
    if (verified) {
      await ctx.db.patch(current._id, verifiedEmailPatch(current, email));
    }
    return current._id;
  }

  // ── 3. Aucune session : connexion e-mail classique ──
  const owner = await findEmailOwner(ctx, email);
  if (owner !== null) {
    // Le compte existant est retrouvé par son adresse : même `userId`,
    // même progression. Le code prouve la possession de l'adresse.
    if (verified) {
      await ctx.db.patch(owner._id, verifiedEmailPatch(owner, email));
    }
    return owner._id;
  }
  // Nouvelle inscription e-mail : le document est créé à la demande, mais
  // l'adresse n'y est écrite qu'APRÈS vérification.
  const created = await ctx.db.insert("users", {});
  if (verified) {
    const fresh = await ctx.db.get(created);
    if (fresh) await ctx.db.patch(created, verifiedEmailPatch(fresh, email));
  }
  return created;
}

/**
 * Crée l'identité e-mail VÉRIFIÉE du compte invité, via l'API serveur
 * exportée `createAccount` de `@convex-dev/auth` 0.0.96.
 *
 * `createAccount` est la seule méthode supportée de cette version qui
 * attache une ligne `authAccounts` sans repasser par une demande de code.
 * L'appel est fait dans `authorize` (`ConvexCredentials`), après preuve du
 * challenge. Elle exécute `auth:store` dans la session courante ; le
 * callback `createOrUpdateUser`
 * reconnaît `linkExistingGuest` et rend le compte de la session. L'API
 * refuse de créer une identité si `providerAccountId` existe déjà : elle
 * renvoie alors le compte existant, et l'appelant vérifie qu'il appartient
 * bien au même `userId`.
 *
 * `profile.emailVerified: true` fait poser `authAccounts.emailVerified`
 * par la bibliothèque elle-même. Aucune écriture directe dans
 * `authAccounts` n'est faite ici.
 */
export async function createVerifiedGuestEmailIdentity(
  ctx: ActionCtx,
  args: { userId: Id<"users">; email: string },
): Promise<{ userId: Id<"users">; accountId: Id<"authAccounts"> }> {
  const linked = await createAccount(ctx, {
    provider: EMAIL_OTP_PROVIDER,
    account: { id: args.email },
    // Le callback maison ajoute `linkExistingGuest`, absent du type de la
    // bibliothèque. Le transtypage est borné à ce seul champ serveur.
    profile: {
      email: args.email,
      emailVerified: true,
      linkExistingGuest: true,
    } as never,
    shouldLinkViaEmail: false,
    shouldLinkViaPhone: false,
  });

  if (linked.user._id !== args.userId) {
    // L'adresse appartient déjà à un autre compte : `createAccount` n'a
    // rien créé et a rendu ce compte. On refuse de changer de session.
    throw new ConvexError("email_already_registered");
  }
  if (
    linked.account.userId !== args.userId ||
    linked.account.provider !== EMAIL_OTP_PROVIDER ||
    linked.account.providerAccountId !== args.email ||
    // `profile.emailVerified: true` fait poser ce champ par la
    // bibliothèque pour une identité neuve. Une ligne héritée peut ne pas
    // l'avoir : le challenge vient de prouver l'adresse, et
    // `users.emailVerificationTime` portera la preuve applicative. En
    // revanche, une valeur DIFFÉRENTE est incohérente et refuse.
    (linked.account.emailVerified !== undefined &&
      linked.account.emailVerified !== args.email)
  ) {
    throw new ConvexError("email_identity_mismatch");
  }
  return {
    userId: linked.user._id as Id<"users">,
    accountId: linked.account._id as Id<"authAccounts">,
  };
}

/** Entrée branchée dans `convexAuth({ callbacks })`. */
export async function resolveAuthUser(
  ctx: MutationCtx,
  args: AuthUserResolutionArgs,
): Promise<Id<"users">> {
  const currentUserId = (await getAuthUserId(ctx)) as Id<"users"> | null;
  return await decideEmailIdentity(ctx, { ...args, currentUserId });
}
