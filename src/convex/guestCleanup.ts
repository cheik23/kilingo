import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

/* ═══════════════════════════════════════════════════════════════════════
   PURGE DES INVITÉS TEMPORAIRES — 28 jours consécutifs d'inactivité.

   Règles appliquées, dans cet ordre :
   1. Seul un compte EXPLICITEMENT invité est éligible :
      `isAnonymous === true`, aucune adresse e-mail, aucun rôle attribué.
      Un compte e-mail, un compte converti, un compte de démonstration
      (rôle) et un compte de type indéterminé ne sont JAMAIS candidats.
   2. Une date d'activité serveur fiable est obligatoire (`lastSeenAt`).
      Un invité sans date est conservé et signalé, jamais supprimé.
   3. L'éligibilité est REVÉRIFIÉE juste avant la suppression, sur la
      lecture fraîche du document — pas seulement sur la sélection.
   4. La tâche est idempotente : un second passage ne supprime rien.
   5. Le mode par défaut est le DRY-RUN. Le mode actif exige un jeton de
      confirmation explicite ; le Cron livré reste en dry-run.

   Aucune donnée personnelle n'est écrite dans le journal d'exécution :
   seulement des compteurs agrégés.
   ═══════════════════════════════════════════════════════════════════════ */

export {
  GUEST_INACTIVITY_DAYS,
  GUEST_INACTIVITY_MS,
} from "../lib/guestPolicy";
import {
  GUEST_INACTIVITY_DAYS,
  GUEST_INACTIVITY_MS,
} from "../lib/guestPolicy";

/** Une exécution ne traite qu'un lot borné : jamais toute la table. */
export const MAX_PURGE_BATCH = 100;

/**
 * Fenêtre de lecture par exécution. Elle absorbe les comptes non éligibles
 * (rôle, démo) qui occupent l'index sans jamais progresser : 5 fois le lot
 * effectif, plafonné, pour ne pas rebalayer la table.
 */
export const MAX_SCAN_WINDOW = MAX_PURGE_BATCH * 5;

/** Plafond de l'inventaire agrégé du dry-run. */
export const MAX_SNAPSHOT = 1_000;

/** Jeton exigé pour le mode actif — évite une suppression par accident. */
export const PURGE_CONFIRMATION = "supprimer-invites-inactifs";

type GuestProfile = Pick<
  Doc<"users">,
  "isAnonymous" | "email" | "emailVerificationTime" | "role"
>;

/**
 * Compte invité temporaire CONFIRMÉ. Le rôle est un marqueur d'exploitation
 * (admin, membre, démonstration) : sa présence exclut la suppression.
 */
export function isTemporaryGuest(user: GuestProfile): boolean {
  if (user.isAnonymous !== true) return false;
  if (typeof user.email === "string" && user.email.trim() !== "") return false;
  if (user.emailVerificationTime !== undefined) return false;
  if (user.role !== undefined) return false;
  return true;
}

/** `now - lastSeenAt >= 28 jours`, en UTC, sur un champ serveur. */
export function isInactivePastRetention(
  lastSeenAt: number | undefined,
  now: number,
): boolean {
  if (typeof lastSeenAt !== "number" || !Number.isFinite(lastSeenAt)) return false;
  return now - lastSeenAt >= GUEST_INACTIVITY_MS;
}

/* ── Suppression en cascade ──────────────────────────────────────────
   Chaque table possède un index dont le PREMIER champ est `userId`.
   `ovLogs` (journal technique, sans index par compte) et les références
   d'audit administrateur (`ovContents.rightsReviewedBy`,
   `ovRightsLedger.actor`) ne sont pas des données personnelles d'invité :
   elles restent intactes et ne sont jamais balayées sans index. */

type UserOwnedTable =
  | "userLanguages"
  | "srsCards"
  | "learningSessions"
  | "goals"
  | "slangFavorites"
  | "userMedia"
  | "mediaJobs"
  | "ovTranscriptions"
  | "ovTranslations"
  | "ovSubtitles"
  | "ovFavorites"
  | "ovHistory"
  | "userStats"
  | "userLootBoxes"
  | "dailyChallenges"
  | "dailySlangProgress"
  | "userCustomization"
  | "userNotifications"
  | "userAchievements"
  | "achievementCounters"
  | "weeklyXp"
  | "weeklyLeaderboard"
  | "userFreezes"
  | "quizHistory"
  | "quizSessions"
  | "aiConversations"
  | "ovBookmarks"
  | "ovPlaylists"
  | "ovCollections"
  | "ovPreferences"
  | "ovSearchHistory"
  | "subscriptions"
  | "shadowQuota"
  | "lsfSignProgress"
  | "lsfSignReports";

type UserOwnedIndex =
  | "by_user"
  | "by_user_content"
  | "by_user_day"
  | "by_user_week";

const USER_OWNED_TABLES: ReadonlyArray<{
  table: UserOwnedTable;
  index: UserOwnedIndex;
}> = [
  { table: "userLanguages", index: "by_user" },
  { table: "srsCards", index: "by_user" },
  { table: "learningSessions", index: "by_user" },
  { table: "goals", index: "by_user" },
  { table: "slangFavorites", index: "by_user" },
  { table: "userMedia", index: "by_user" },
  { table: "mediaJobs", index: "by_user" },
  { table: "ovTranscriptions", index: "by_user" },
  { table: "ovTranslations", index: "by_user" },
  { table: "ovSubtitles", index: "by_user_content" },
  { table: "ovFavorites", index: "by_user" },
  { table: "ovHistory", index: "by_user" },
  { table: "userStats", index: "by_user" },
  { table: "userLootBoxes", index: "by_user" },
  { table: "dailyChallenges", index: "by_user_day" },
  { table: "dailySlangProgress", index: "by_user_day" },
  { table: "userCustomization", index: "by_user" },
  { table: "userNotifications", index: "by_user" },
  { table: "userAchievements", index: "by_user" },
  { table: "achievementCounters", index: "by_user" },
  { table: "weeklyXp", index: "by_user_week" },
  { table: "weeklyLeaderboard", index: "by_user_week" },
  { table: "userFreezes", index: "by_user" },
  { table: "quizHistory", index: "by_user" },
  { table: "quizSessions", index: "by_user" },
  { table: "aiConversations", index: "by_user" },
  { table: "ovBookmarks", index: "by_user" },
  { table: "ovPlaylists", index: "by_user" },
  { table: "ovCollections", index: "by_user" },
  { table: "ovPreferences", index: "by_user" },
  { table: "ovSearchHistory", index: "by_user" },
  { table: "subscriptions", index: "by_user" },
  { table: "shadowQuota", index: "by_user" },
  { table: "lsfSignProgress", index: "by_user" },
  { table: "lsfSignReports", index: "by_user" },
];

async function deleteByUserIndex(
  ctx: MutationCtx,
  table: UserOwnedTable,
  index: UserOwnedIndex,
  userId: Id<"users">,
): Promise<void> {
  // Le couple (table, index) est une liste littérale fermée ci-dessus :
  // le nom dynamique est exact à l'exécution. Le transtypage est borné à
  // un type littéral, pas à `any`.
  const rows = await ctx.db
    .query(table as "userLanguages")
    .withIndex(index as "by_user", (q) => q.eq("userId", userId))
    .collect();
  for (const row of rows) await ctx.db.delete(row._id);
}

/**
 * Supprime l'identité d'authentification AVANT le document utilisateur :
 * sessions, jetons de rafraîchissement, comptes et codes de vérification.
 * Sans cela, l'identité resterait active et pourrait recréer une session.
 */
async function deleteAuthIdentity(
  ctx: MutationCtx,
  userId: Id<"users">,
): Promise<void> {
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
    .collect();
  for (const account of accounts) {
    const codes = await ctx.db
      .query("authVerificationCodes")
      .withIndex("accountId", (q) => q.eq("accountId", account._id))
      .collect();
    for (const code of codes) await ctx.db.delete(code._id);
    await ctx.db.delete(account._id);
  }

  const sessions = await ctx.db
    .query("authSessions")
    .withIndex("userId", (q) => q.eq("userId", userId))
    .collect();
  for (const session of sessions) {
    const tokens = await ctx.db
      .query("authRefreshTokens")
      .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
      .collect();
    for (const token of tokens) await ctx.db.delete(token._id);
    await ctx.db.delete(session._id);
  }
}

/**
 * Supprime un invité et TOUTES ses données. Une seule transaction : en cas
 * d'échec, rien n'est supprimé (aucun profil fantôme, aucune ligne orpheline).
 */
async function deleteGuestAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
): Promise<void> {
  // Fichiers audio/vidéo possédés : le blob part avec la ligne `userMedia`.
  const media = await ctx.db
    .query("userMedia")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  for (const row of media) {
    if (!row.storageId) continue;
    try {
      await ctx.storage.delete(row.storageId);
    } catch {
      // Blob déjà absent : la ligne reste supprimée ci-dessous.
    }
  }

  for (const { table, index } of USER_OWNED_TABLES) {
    await deleteByUserIndex(ctx, table, index, userId);
  }

  const asReferrer = await ctx.db
    .query("referrals")
    .withIndex("by_referrer", (q) => q.eq("referrerId", userId))
    .collect();
  for (const row of asReferrer) await ctx.db.delete(row._id);

  const asReferred = await ctx.db
    .query("referrals")
    .withIndex("by_referred", (q) => q.eq("referredId", userId))
    .collect();
  for (const row of asReferred) await ctx.db.delete(row._id);

  await deleteAuthIdentity(ctx, userId);
  await ctx.db.delete(userId);
}

/**
 * PURGE — dry-run par défaut.
 *
 * `now` et `confirm` sont réservés aux appels INTERNES (Cron, CLI admin,
 * tests contrôlés) : une fonction interne n'est pas adressable par un client.
 */
export const purgeInactiveGuests = internalMutation({
  args: {
    dryRun: v.boolean(),
    limit: v.optional(v.number()),
    now: v.optional(v.number()),
    confirm: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const limit = Math.min(
      Math.max(Math.trunc(args.limit ?? MAX_PURGE_BATCH), 1),
      MAX_PURGE_BATCH,
    );
    if (!args.dryRun && args.confirm !== PURGE_CONFIRMATION) {
      throw new Error("guest_purge_confirmation_required");
    }
    const cutoff = now - GUEST_INACTIVITY_MS;
    const scanWindow = Math.min(limit * 5, MAX_SCAN_WINDOW);

    const [candidates, snapshot] = await Promise.all([
      ctx.db
        .query("users")
        .withIndex("by_anonymous_lastSeen", (q) =>
          // `gt("lastSeenAt", 0)` écarte les documents SANS date : un champ
          // optionnel absent est indexé avant toute valeur et serait sinon
          // rendu par `lte`. La garde de relecture ci-dessous reste la
          // seconde barrière, jamais la seule.
          q.eq("isAnonymous", true).gt("lastSeenAt", 0).lte("lastSeenAt", cutoff),
        )
        .take(scanWindow + 1),
      args.dryRun
        ? ctx.db.query("users").take(MAX_SNAPSHOT)
        : Promise.resolve([] as Doc<"users">[]),
    ]);

    const scanTruncated = candidates.length > scanWindow;
    const batch = candidates.slice(0, scanWindow);

    let eligible = 0;
    let deleted = 0;
    let keptNotEligible = 0;
    let stoppedAtBatchLimit = false;

    for (const candidate of batch) {
      if (!args.dryRun && eligible >= limit) {
        stoppedAtBatchLimit = true;
        break;
      }
      // Relecture fraîche : la décision se prend sur l'état ACTUEL.
      const fresh = await ctx.db.get(candidate._id);
      const lastSeenAt = fresh?.lastSeenAt;
      if (
        !fresh ||
        !isTemporaryGuest(fresh) ||
        typeof lastSeenAt !== "number" ||
        !isInactivePastRetention(lastSeenAt, now)
      ) {
        keptNotEligible += 1;
        continue;
      }
      eligible += 1;
      if (args.dryRun) continue;
      // Aucun try/catch : une erreur annule TOUTE la transaction (aucune
      // suppression partielle, aucun profil fantôme). Le Cron réessaiera.
      await deleteGuestAccount(ctx, fresh._id);
      deleted += 1;
    }

    // Inventaire agrégé du dry-run — aucun identifiant, aucune adresse.
    let guestsConfirmed = 0;
    let emailAccounts = 0;
    let indeterminate = 0;
    let guestsWithoutActivityDate = 0;
    let roleAccounts = 0;
    for (const user of snapshot) {
      const hasEmail =
        typeof user.email === "string" && user.email.trim() !== "";
      if (hasEmail) {
        emailAccounts += 1;
      } else if (user.isAnonymous === true) {
        // Un rôle est un marqueur d'exploitation : ces comptes sont comptés
        // À PART, jamais dans les « invités confirmés » (catégorie C).
        if (user.role !== undefined) roleAccounts += 1;
        else guestsConfirmed += 1;
        if (typeof user.lastSeenAt !== "number") guestsWithoutActivityDate += 1;
      } else {
        indeterminate += 1;
      }
    }

    const truncatedSnapshot = snapshot.length >= MAX_SNAPSHOT;

    await ctx.db.insert("guestCleanupRuns", {
      startedAt: now,
      finishedAt: Date.now(),
      dryRun: args.dryRun,
      scanned: snapshot.length,
      candidates: batch.length,
      eligible,
      deleted,
      truncated: scanTruncated || truncatedSnapshot || stoppedAtBatchLimit,
    });

    return {
      dryRun: args.dryRun,
      retentionDays: GUEST_INACTIVITY_DAYS,
      cutoff,
      scanned: snapshot.length,
      guestsConfirmed,
      roleAccounts,
      emailAccounts,
      indeterminate,
      guestsWithoutActivityDate,
      candidates: batch.length,
      eligible,
      deleted,
      keptNotEligible,
      truncated: scanTruncated || truncatedSnapshot || stoppedAtBatchLimit,
    };
  },
  returns: v.object({
    dryRun: v.boolean(),
    retentionDays: v.number(),
    cutoff: v.number(),
    scanned: v.number(),
    guestsConfirmed: v.number(),
    roleAccounts: v.number(),
    emailAccounts: v.number(),
    indeterminate: v.number(),
    guestsWithoutActivityDate: v.number(),
    candidates: v.number(),
    eligible: v.number(),
    deleted: v.number(),
    keptNotEligible: v.number(),
    truncated: v.boolean(),
  }),
});

