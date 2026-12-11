/* P037 — INVITATION ET CONVERSION DU COMPTE INVITÉ.

   Le parcours « sans compte » est un vrai compte INVITÉ, pas une démo :
   · `users._creationTime` décide de la première invitation (7 jours) ;
   · cette date ne sert JAMAIS à la purge, qui exige `lastSeenAt` ;
   · après conversion e-mail, le même `userId` est conservé (callback
     `createOrUpdateUser`, voir `emailIdentity.ts`) et l'invitation
     disparaît définitivement.

   Toutes les mutations ci-dessous exigent la session du compte concerné :
   un invité ne peut ni lire ni reporter l'état d'un autre compte. */

import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { hasEmailIdentity } from "./accountClassification";
import {
  isConvertibleGuest,
  isUnprovenEmailReservation,
} from "./emailIdentity";
import {
  canOfferGuestProtection,
  nextProtectionPromptAt,
  recordPromptShown,
} from "../lib/guestProtection";
import { isValidEmail, normalizeEmail } from "../lib/emailAddress";

export type ProtectionStatus = {
  userId: Id<"users">;
  isGuest: boolean;
  protected: boolean;
  email: string | null;
  eligible: boolean;
  accountCreatedAt: number;
  nextPromptAt: number | null;
};

async function requireUser(
  ctx: QueryCtx | MutationCtx,
): Promise<Doc<"users">> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("guest_protection_signed_out");
  const user = await ctx.db.get(userId as Id<"users">);
  if (!user) throw new ConvexError("guest_protection_signed_out");
  return user;
}

function protectionStatus(user: Doc<"users">): ProtectionStatus {
  const isGuest = isConvertibleGuest(user);
  const protectedAccount = hasEmailIdentity(user);
  return {
    userId: user._id,
    isGuest,
    protected: protectedAccount,
    email: user.email ?? null,
    eligible: canOfferGuestProtection({
      now: Date.now(),
      accountCreatedAt: user._creationTime,
      isAnonymous: user.isAnonymous,
      isDemo: user.isDemo,
      accountType: user.accountType,
      email: user.email,
      emailVerificationTime: user.emailVerificationTime,
      role: user.role,
      prompt: user.guestProtectionPrompt,
      // L'invitation n'est montée que sur « Mon espace », hors des routes
      // d'apprentissage (quiz, révision, shadowing, sommeil, conversation).
      learningSurfaceActive: false,
    }),
    accountCreatedAt: user._creationTime,
    nextPromptAt: user.guestProtectionPrompt?.nextPromptAt ?? null,
  };
}

/** État de l'invitation pour le compte connecté. `null` si déconnecté. */
export const status = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId as Id<"users">);
    if (!user) return null;
    return protectionStatus(user);
  },
  returns: v.union(
    v.null(),
    v.object({
      userId: v.id("users"),
      isGuest: v.boolean(),
      protected: v.boolean(),
      email: v.union(v.string(), v.null()),
      eligible: v.boolean(),
      accountCreatedAt: v.number(),
      nextPromptAt: v.union(v.number(), v.null()),
    }),
  ),
});

/**
 * Enregistre l'AFFICHAGE de l'invitation. Idempotent dans la même journée :
 * un second appel ne recompte pas et ne reporte rien. Ne fait rien si la
 * politique refuse l'affichage (compte protégé, récent, déjà reporté).
 */
export const markPromptShown = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    if (!isConvertibleGuest(user)) return { shown: false as const };
    const now = Date.now();
    const eligible = canOfferGuestProtection({
      now,
      accountCreatedAt: user._creationTime,
      isAnonymous: user.isAnonymous,
      isDemo: user.isDemo,
      accountType: user.accountType,
      email: user.email,
      emailVerificationTime: user.emailVerificationTime,
      role: user.role,
      prompt: user.guestProtectionPrompt,
    });
    if (!eligible) return { shown: false as const };
    const prompt = recordPromptShown(user.guestProtectionPrompt, now);
    await ctx.db.patch(user._id, { guestProtectionPrompt: prompt });
    return {
      shown: true as const,
      nextPromptAt: prompt.nextPromptAt ?? null,
    };
  },
  returns: v.object({
    shown: v.boolean(),
    nextPromptAt: v.optional(v.union(v.number(), v.null())),
  }),
});

/**
 * « Plus tard » : la prochaine invitation est repoussée de 7 jours.
 * Aucune autre écriture, aucune promesse de suppression.
 */
export const postponePrompt = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    if (!isConvertibleGuest(user)) {
      throw new ConvexError("guest_protection_not_guest");
    }
    const now = Date.now();
    const nextPromptAt = nextProtectionPromptAt(now);
    const previous = user.guestProtectionPrompt;
    await ctx.db.patch(user._id, {
      guestProtectionPrompt: {
        firstShownAt: previous?.firstShownAt ?? now,
        lastShownAt: now,
        nextPromptAt,
        shownCount: previous?.shownCount ?? 0,
      },
    });
    return { nextPromptAt };
  },
  returns: v.object({ nextPromptAt: v.number() }),
});

/**
 * PRÉCONTRÔLE de l'adresse avant l'envoi d'un code. Aucun e-mail n'est
 * envoyé ici. Le but est un message clair quand l'adresse possède déjà un
 * compte : la session invitée n'est ni écrasée, ni fusionnée, ni fermée.
 * Le callback d'authentification revérifie la même règle au moment réel.
 */
export const checkEmailProtection = mutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (!isConvertibleGuest(user)) {
      throw new ConvexError("guest_protection_not_guest");
    }
    const email = normalizeEmail(args.email);
    if (!isValidEmail(email)) {
      return { ok: false as const, reason: "invalid_email" as const };
    }

    // Une identité e-mail existante est une identité d'AUTHENTIFICATION,
    // pas seulement un champ du profil : on interroge TOUS les fournisseurs
    // par l'index d'adresse, pas seulement `email-otp`.
    const accounts = await ctx.db
      .query("authAccounts")
      .withIndex("by_providerAccountId", (q) =>
        q.eq("providerAccountId", email),
      )
      .take(8);
    // Une réservation `email-otp` SANS PREUVE (ancien fournisseur Email)
    // n'oppose aucun droit : elle sera libérée après la preuve. Les
    // identités vérifiées et les autres fournisseurs restent bloquants.
    const relevant: typeof accounts = [];
    for (const account of accounts) {
      if (await isUnprovenEmailReservation(ctx, account, email)) continue;
      relevant.push(account);
    }
    const identityOwners = new Set(relevant.map((account) => account.userId));
    if (
      identityOwners.size > 1 ||
      (accounts.length === 8 && relevant.length > 0)
    ) {
      return { ok: false as const, reason: "email_identity_ambiguous" as const };
    }
    if (relevant[0] && relevant[0].userId !== user._id) {
      return { ok: false as const, reason: "email_already_registered" as const };
    }

    // Défense supplémentaire : une donnée historique peut porter l'adresse
    // dans `users` sans ligne `authAccounts`. Seule une vérification prouve
    // la propriété ; un champ non vérifié est ignoré puis nettoyé.
    const owners = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", email))
      .take(4);
    if (owners.length >= 4) {
      return { ok: false as const, reason: "email_identity_ambiguous" as const };
    }
    const verified = owners.filter(
      (owner) => owner.emailVerificationTime !== undefined,
    );
    if (verified.length > 1) {
      return { ok: false as const, reason: "email_identity_ambiguous" as const };
    }
    if (verified[0] && verified[0]._id !== user._id) {
      return { ok: false as const, reason: "email_already_registered" as const };
    }

    return { ok: true as const, email };
  },
  returns: v.object({
    ok: v.boolean(),
    email: v.optional(v.string()),
    reason: v.optional(
      v.union(
        v.literal("invalid_email"),
        v.literal("email_already_registered"),
        v.literal("email_identity_ambiguous"),
      ),
    ),
  }),
});
