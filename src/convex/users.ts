import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { isInterfaceLanguage } from "../lib/interfaceLanguages";
import {
  isValidDisplayName,
  normalizeDisplayName,
} from "./userIdentity";
import { classifyAccount } from "./accountClassification";
/** Écriture de `lastSeenAt` au plus une fois par heure et par compte. */
const ACTIVITY_TOUCH_INTERVAL_MS = 3_600_000;

/**
 * Get the current signed in user. Returns null if the user is not signed in.
 * Usage: const signedInUser = await ctx.runQuery(api.authHelpers.currentUser);
 * THIS FUNCTION IS READ-ONLY. DO NOT MODIFY.
 */
export const currentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    return await ctx.db.get(userId);
  },
});

const GOALS = [5, 10, 20, 30] as const;

/** Set the daily practice goal (minutes). Defaults to 10 when never set. */
export const setDailyGoal = mutation({
  args: { minutes: v.union(
    v.literal(5),
    v.literal(10),
    v.literal(20),
    v.literal(30),
  ) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    if (!GOALS.includes(args.minutes)) {
      throw new Error("Objectif invalide");
    }
    await ctx.db.patch(userId, { dailyGoalMinutes: args.minutes });
    return { ok: true as const, dailyGoalMinutes: args.minutes };
  },
  returns: v.object({
    ok: v.literal(true),
    dailyGoalMinutes: v.number(),
  }),
});

/**
 * Enregistre la langue de l'INTERFACE dans le profil.
 *
 * Distincte des langues d'apprentissage : cette mutation ne touche ni
 * `learningLanguages`, ni le focus actif, ni aucune progression. Le code
 * est validé contre la liste réellement prise en charge — une valeur
 * arbitraire renvoyée par un client modifié est refusée, pas stockée.
 */
export const setInterfaceLanguage = mutation({
  args: { language: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Not signed in");
    if (!isInterfaceLanguage(args.language)) {
      throw new Error("interface_language_unsupported");
    }
    await ctx.db.patch(userId, { interfaceLanguage: args.language });
    return { ok: true as const, language: args.language };
  },
  returns: v.object({
    ok: v.literal(true),
    language: v.string(),
  }),
});

/**
 * Met à jour l’affichage public du profil (pseudo visible dans le header,
 * le classement et les succès). Validation côté serveur UNIQUEMENT :
 * 3 à 20 points de code après normalisation (NFC, espaces réduits, bords
 * nettoyés), au moins une lettre ou un chiffre. C'est la seule écriture du
 * pseudo : `users.displayName` est la source de vérité publique.
 */
export const updateDisplayName = mutation({
  args: { displayName: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new Error("Not signed in");
    }
    const trimmed = normalizeDisplayName(args.displayName);
    if (!isValidDisplayName(trimmed)) {
      throw new Error("display_name_invalid");
    }
    await ctx.db.patch(userId, { displayName: trimmed });
    return { ok: true as const, displayName: trimmed };
  },
  returns: v.object({
    ok: v.literal(true),
    displayName: v.string(),
  }),
});

/**
 * Marque une activité AUTHENTIFIÉE réelle pour un compte invité.
 *
 * Le parcours « sans compte » est un vrai compte INVITÉ, pas une démo :
 * son activité est suivie normalement. Seuls les comptes e-mail, staff,
 * test et les comptes ARTIFICIELS explicitement marqués `isDemo` (ou
 * `accountType: "demo"`) sont ignorés.
 *
 * - appelée par l'application sur ouverture/navigation/reprise d'onglet ;
 * - écriture limitée à une fois par heure (`ACTIVITY_TOUCH_INTERVAL_MS`) ;
 * - une page publique sans session ne peut pas appeler cette mutation ;
 * - c'est aussi le point où le TYPE `guest` est PERSISTÉ : la purge
 *   n'accepte aucun compte dont le type n'a jamais été confirmé.
 * - après conversion e-mail, le compte n'est plus anonyme : la mutation
 *   ne touche plus rien (`reason: "permanent"`).
 */
export const touchActivity = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return { updated: false, reason: "signed_out" };

    const user = await ctx.db.get(userId);
    if (!user) return { updated: false, reason: "missing" };
    // Un compte ARTIFICIEL explicitement marqué ne reçoit ni date
    // d'activité, ni type `guest`. Un invité réel n'arrive jamais ici.
    if (user.isDemo === true || user.accountType === "demo") {
      return { updated: false, reason: "demo" };
    }
    // Classification DÉRIVÉE, jamais `isAnonymous` seul : un compte
    // e-mail, à rôle, de test ou au statut contradictoire n'écrit rien.
    if (classifyAccount(user) !== "guest") {
      return { updated: false, reason: "permanent" };
    }

    const now = Date.now();
    if (
      typeof user.lastSeenAt === "number" &&
      now - user.lastSeenAt < ACTIVITY_TOUCH_INTERVAL_MS
    ) {
      // Une activité récente a déjà été enregistrée. Le type, lui, peut
      // manquer sur un compte historique : on le confirme une seule fois.
      if (user.accountType === undefined) {
        await ctx.db.patch(userId, { accountType: "guest" });
      }
      return { updated: false, reason: "throttled" };
    }

    await ctx.db.patch(userId, {
      lastSeenAt: now,
      // Persiste le type : la purge exige ce champ. Un type déjà écrit et
      // différent de `guest` n'arrive jamais ici (classify l'aurait protégé).
      accountType: "guest",
    });
    return { updated: true, reason: "touched" };
  },
  returns: v.object({
    updated: v.boolean(),
    reason: v.string(),
  }),
});

