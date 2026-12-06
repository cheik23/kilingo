import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { isInterfaceLanguage } from "../lib/interfaceLanguages";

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
 * le classement et les succès). Validation côté serveur uniquement :
 * 3 à 20 caractères non vides après trimming.
 */
export const updateDisplayName = mutation({
  args: { displayName: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new Error("Not signed in");
    }
    const trimmed = args.displayName.trim();
    if (trimmed.length < 3 || trimmed.length > 20) {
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

