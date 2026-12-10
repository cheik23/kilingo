import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  classifyAccount,
  guestPurgeBlockReason,
  hasEmailIdentity,
} from "./accountClassification";

/* ═══════════════════════════════════════════════════════════════════════
   PURGE DES INVITÉS TEMPORAIRES — 28 jours consécutifs d'inactivité.

   Contrôles appliqués, dans cet ordre :
   1. TYPE PERSISTÉ : seul `users.accountType === "guest"` est candidat.
      Un type absent, `demo`, `email`, `staff`, `test` ou `unknown` est
      protégé. `isAnonymous` seul ne suffit JAMAIS.
   2. MARQUEURS : `isDemo === true` et tout rôle attribué excluent le
      compte, même si le type déclaré dit « guest ».
   3. IDENTITÉ E-MAIL : une adresse ou une vérification d'e-mail exclut
      le compte (invité converti compris).
   4. DATE SERVEUR : `lastSeenAt` doit exister et être antérieure de
      28 jours au moins. Une réactivation réécrit ce champ et remet le
      délai à zéro.
   5. RELECTURE FRAÎCHE : la décision se prend sur l'état ACTUEL, relu
      juste avant la suppression (transaction Convex sérialisable).
   6. RÉFÉRENCES PARTAGÉES : un fichier audio partagé avec un autre
      compte, un abonnement payant ou une référence de parrainage
      partagée ne sont jamais détruits par cette tâche.

   Idempotence : un second passage ne supprime rien. Le lot est borné.
   Le mode par défaut est le DRY-RUN ; le mode actif exige un jeton de
   confirmation explicite. Le Cron livré reste en dry-run.

   Les fichiers audio ne sont PAS supprimés dans la transaction du compte :
   ils sont inscrits dans `storageDeletions` puis effacés par une tâche
   séparée, idempotente et traçable (`processStorageDeletions`).

   Le journal d'exécution contient des compteurs agrégés et, pour la
   reprise, `nextCandidateCursor`. Ce curseur est une métadonnée de
   pagination OPAQUE et PSEUDONYME : il encode la position de la page,
   donc la clé du dernier candidat (possiblement son `_id`). Ce n'est pas
   un compteur. Sa valeur brute ne doit jamais apparaître dans un log
   public ni dans un rapport destiné à l'utilisateur final.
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
 * Taille d'UNE page de candidats, par exécution : 5 fois le lot effectif,
 * plafonnée à 500. Les comptes d'un autre type que `guest` ne l'occupent
 * jamais. Un compte `guest` PROTÉGÉ (rôle, e-mail, fichier partagé,
 * abonnement) peut l'occuper : la reprise par curseur
 * (`nextCandidateCursor`) garantit qu'il ne masque pas indéfiniment un
 * invité éligible situé derrière lui.
 */
export const MAX_SCAN_WINDOW = MAX_PURGE_BATCH * 5;

/** Plafond de l'inventaire agrégé du dry-run. */
export const MAX_SNAPSHOT = 1_000;

/** Plafond de la file de suppression différée traitée par passage. */
export const MAX_STORAGE_DELETIONS = 100;

/** Jeton exigé pour le mode actif — évite une suppression par accident. */
export const PURGE_CONFIRMATION = "supprimer-invites-inactifs";

/**
 * Jeton du classement des invités historiques. DISTINCT du jeton de purge :
 * classer ne supprime rien, et supprimer ne classe rien.
 */
export const CLASSIFICATION_CONFIRMATION = "classer-invites-historiques";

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
   `ovLogs` est anonymisé (la ligne technique reste, la référence part)
   via son index `by_user`. Les références d'audit administrateur
   (`ovContents.rightsReviewedBy`, `ovRightsLedger.actor`) ne peuvent
   viser qu'un compte à rôle : un `guest` n'en a jamais. */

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
 * Fichiers audio/vidéo d'un compte qui sont AUSSI référencés par un autre
 * compte. Aucun de ces fichiers ne doit être supprimé : la purge refuse
 * alors le compte entier (aucune suppression partielle).
 */
async function findSharedStorageIds(
  ctx: MutationCtx,
  userId: Id<"users">,
): Promise<Id<"_storage">[]> {
  const media = await ctx.db
    .query("userMedia")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  const shared: Id<"_storage">[] = [];
  for (const row of media) {
    if (!row.storageId) continue;
    const referencing = await ctx.db
      .query("userMedia")
      .withIndex("by_storage", (q) => q.eq("storageId", row.storageId))
      .collect();
    if (referencing.some((other) => other.userId !== userId)) {
      shared.push(row.storageId);
    }
  }
  return shared;
}

/** Un abonnement payant (même expiré) protège le compte. */
async function hasSubscription(
  ctx: MutationCtx,
  userId: Id<"users">,
): Promise<boolean> {
  const row = await ctx.db
    .query("subscriptions")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
  return row !== null;
}

/**
 * Inscrit un fichier dans la file de suppression différée, une seule fois
 * par identifiant de stockage. Idempotent : un second appel ne crée pas de
 * doublon.
 */
async function enqueueStorageDeletions(
  ctx: MutationCtx,
  storageIds: ReadonlyArray<Id<"_storage">>,
  userId: Id<"users">,
  now: number,
): Promise<number> {
  let queued = 0;
  for (const storageId of new Set(storageIds)) {
    const existing = await ctx.db
      .query("storageDeletions")
      .withIndex("by_storage", (q) => q.eq("storageId", storageId))
      .first();
    if (existing) continue;
    await ctx.db.insert("storageDeletions", {
      storageId,
      userId,
      requestedAt: now,
      status: "pending",
    });
    queued += 1;
  }
  return queued;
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

type DeletionResult = {
  queuedStorageDeletions: number;
  sharedReferencesKept: number;
  anonymizedLogs: number;
};

/**
 * Supprime un invité et TOUTES ses données propres, dans une seule
 * transaction : en cas d'échec, rien n'est supprimé (aucun profil fantôme,
 * aucune ligne orpheline).
 *
 * Les références PARTAGÉES ne sont jamais détruites :
 * - un fichier audio référencé par un autre compte a déjà fait échouer le
 *   précontrôle ; il n'arrive jamais ici ;
 * - une ligne `referrals` dont l'autre partie est un autre compte est
 *   conservée (historique du parrain ou du filleul) ;
 * - une ligne `ovLogs` reste, seule la référence au compte est retirée.
 */
async function deleteGuestAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  now: number,
): Promise<DeletionResult> {
  const media = await ctx.db
    .query("userMedia")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  const storageIds = media
    .map((row) => row.storageId)
    .filter((id): id is Id<"_storage"> => id !== undefined);
  const queuedStorageDeletions = await enqueueStorageDeletions(
    ctx,
    storageIds,
    userId,
    now,
  );

  for (const { table, index } of USER_OWNED_TABLES) {
    await deleteByUserIndex(ctx, table, index, userId);
  }

  // Parrainage : une ligne self-référente appartient au seul compte
  // supprimé. Toute ligne partagée avec un autre compte est conservée.
  let sharedReferencesKept = 0;
  const asReferrer = await ctx.db
    .query("referrals")
    .withIndex("by_referrer", (q) => q.eq("referrerId", userId))
    .collect();
  for (const row of asReferrer) {
    if (row.referredId === userId) await ctx.db.delete(row._id);
    else sharedReferencesKept += 1;
  }
  const asReferred = await ctx.db
    .query("referrals")
    .withIndex("by_referred", (q) => q.eq("referredId", userId))
    .collect();
  for (const row of asReferred) {
    if (row.referrerId === userId) await ctx.db.delete(row._id);
    else sharedReferencesKept += 1;
  }

  // Journal technique : la ligne reste (traçabilité), la référence part.
  const logs = await ctx.db
    .query("ovLogs")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  for (const log of logs) await ctx.db.patch(log._id, { userId: undefined });

  await deleteAuthIdentity(ctx, userId);
  await ctx.db.delete(userId);

  return {
    queuedStorageDeletions,
    sharedReferencesKept,
    anonymizedLogs: logs.length,
  };
}

/**
 * Reconnaît l'unique erreur qui autorise un repli de pagination :
 * `InvalidCursor`, levée quand le curseur ne décrit plus la requête.
 *
 * Forme vérifiée dans `convex@1.46.0` : `performAsyncSyscall` convertit
 * toute erreur de syscall qui porte `data` en `ConvexError`
 * (`node_modules/convex/dist/cjs/server/impl/syscall.js`). Le hook officiel
 * `usePaginatedQuery` teste exactement
 * `data.isConvexSystemError === true && data.paginationError === "InvalidCursor"`
 * (`dist/cjs/react/use_paginated_query.js`). Le repli sur le message couvre
 * le cas où le backend renvoie l'erreur sans `data` : le client lève alors
 * un `Error` simple. Toute autre erreur est laissée passer.
 */
export function isInvalidCursorError(error: unknown): boolean {
  // Règle officielle : le message suffit (c'est un OR, pas un ET). Le client
  // `usePaginatedQuery` teste le message AVANT la forme structurée.
  if (error instanceof Error && error.message.includes("InvalidCursor")) {
    return true;
  }
  if (!(error instanceof ConvexError)) return false;
  const data = error.data;
  if (typeof data !== "object" || data === null) return false;
  const record = data as Record<string, unknown>;
  return (
    record.isConvexSystemError === true &&
    record.paginationError === "InvalidCursor"
  );
}

/**
 * Lit une page avec un curseur. Seul `InvalidCursor` déclenche une seconde
 * lecture depuis le début ; toutes les autres erreurs sont relancées telles
 * quelles. Une panne de base, de validation ou interne ne doit jamais
 * devenir `cursorRejected`.
 *
 * Exporté pour être testé avec des erreurs simulées, sans dépendre du
 * comportement du mock de `convex-test` (qui n'implémente pas
 * `InvalidCursor`).
 */
export async function fetchPageWithCursorFallback<T>(
  fetchPage: (cursor: string | null) => Promise<T>,
  cursor: string | null,
): Promise<{ page: T; rejected: boolean }> {
  if (cursor === null) return { page: await fetchPage(null), rejected: false };
  try {
    return { page: await fetchPage(cursor), rejected: false };
  } catch (error) {
    if (!isInvalidCursorError(error)) throw error;
    return { page: await fetchPage(null), rejected: true };
  }
}

/**
 * PURGE — dry-run par défaut.
 *
 * `now`, `confirm`, `cursor` et `restart` sont réservés aux appels INTERNES
 * (Cron, CLI admin, tests contrôlés) : une fonction interne n'est pas
 * adressable par un client.
 *
 * REPRISE DES CANDIDATS
 * La sélection par index ne renvoie que des invités au TYPE PERSISTÉ : un
 * compte `demo`, `staff`, `test`, e-mail ou non classé n'entre jamais dans la
 * fenêtre. Il reste un cas de famine : un compte `guest` PROTÉGÉ par un rôle,
 * un e-mail, un fichier partagé ou un abonnement garde une date ancienne et
 * occupe donc l'index en permanence. Sans reprise, il masquerait à jamais
 * l'invité éligible situé derrière lui.
 *
 * La fenêtre est donc paginée :
 * - une page fait au plus `candidateScanLimit` comptes ;
 * - le curseur de la page suivante est enregistré dans `guestCleanupRuns` ;
 * - le passage suivant reprend à ce curseur, sauf `cursor` explicite ou
 *   `restart: true` ;
 * - si le lot de suppressions est atteint, le curseur NE PROGRESSE PAS : le
 *   passage suivant relit la même page, dont la tête a avancé des comptes
 *   réellement supprimés. Aucun invité éligible n'est sauté ;
 * - à la fin du parcours, le curseur repart de zéro : le cycle suivant
 *   réexamine les comptes protégés, qui peuvent s'être libérés.
 */
export const purgeInactiveGuests = internalMutation({
  args: {
    dryRun: v.boolean(),
    limit: v.optional(v.number()),
    now: v.optional(v.number()),
    confirm: v.optional(v.string()),
    /** Curseur de reprise explicite. Absent = curseur enregistré. */
    cursor: v.optional(v.string()),
    /** Ignore le curseur enregistré et repart du plus ancien candidat. */
    restart: v.optional(v.boolean()),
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
    const candidateScanLimit = Math.min(limit * 5, MAX_SCAN_WINDOW);

    // Reprise : un curseur explicite gagne ; sinon le dernier passage connu.
    // La borne du curseur est FIGÉE avec lui (`nextCandidateCutoff`) : la
    // requête reprise est alors identique à celle qui a produit le curseur.
    // Le délai de 28 jours reste évalué sur `now`, donc plus strict ou égal.
    let startCursor: string | null = args.cursor ?? null;
    let scanCutoff = cutoff;
    let resumed = false;
    if (args.restart !== true && args.cursor === undefined) {
      // Ordre de CRÉATION (`_creationTime`), pas `startedAt` : `startedAt`
      // vaut `args.now`, une valeur fournie par l'appelant. Une date future
      // imposerait le point de reprise de tous les passages suivants. Les
      // métadonnées système, elles, ne sont pas fournies par l'appelant.
      const previous = await ctx.db
        .query("guestCleanupRuns")
        .order("desc")
        .first();
      if (previous?.nextCandidateCursor) {
        startCursor = previous.nextCandidateCursor;
        scanCutoff = previous.nextCandidateCutoff ?? cutoff;
        resumed = true;
      }
    }

    const candidatePage = async (cursor: string | null) =>
      ctx.db
        .query("users")
        // Le TYPE est la clé de sélection. `gt("lastSeenAt", 0)` écarte les
        // documents SANS date : un champ optionnel absent est indexé avant
        // toute valeur et serait sinon rendu par `lte`. La garde de
        // relecture ci-dessous reste la seconde barrière, jamais la seule.
        .withIndex("by_accountType_lastSeen", (q) =>
          q
            .eq("accountType", "guest")
            .gt("lastSeenAt", 0)
            .lte("lastSeenAt", scanCutoff),
        )
        .paginate({ numItems: candidateScanLimit, cursor });

    const fetched = await fetchPageWithCursorFallback(
      candidatePage,
      startCursor,
    );
    const page = fetched.page;
    const cursorRejected = fetched.rejected;
    if (cursorRejected) {
      // Seul `InvalidCursor` arrive ici. Le curseur enregistré ne décrit
      // plus cette requête : on repart du début, avec la borne de la
      // tentative courante, et le rapport le dit.
      resumed = false;
      startCursor = null;
      scanCutoff = cutoff;
    }

    // On lit UN document de plus que la fenêtre : c'est la seule façon de
    // distinguer « exactement 1 000 » de « plus de 1 000 » sans compter
    // toute la table. Le document supplémentaire n'entre dans aucun
    // compteur : `snapshot` est coupé à `MAX_SNAPSHOT`.
    const inventoryRows: Doc<"users">[] = args.dryRun
      ? await ctx.db.query("users").take(MAX_SNAPSHOT + 1)
      : [];
    const snapshot = inventoryRows.slice(0, MAX_SNAPSHOT);

    let eligible = 0;
    let deleted = 0;
    let keptNotEligible = 0;
    let skippedSharedStorage = 0;
    let skippedFinancialRecords = 0;
    let sharedReferencesKept = 0;
    let anonymizedLogs = 0;
    let queuedStorageDeletions = 0;
    let stoppedAtBatchLimit = false;

    for (const candidate of page.page) {
      // Relecture fraîche : la décision se prend sur l'état ACTUEL.
      const fresh = await ctx.db.get(candidate._id);
      const lastSeenAt = fresh?.lastSeenAt;
      if (
        !fresh ||
        guestPurgeBlockReason(fresh) !== null ||
        !isInactivePastRetention(lastSeenAt, now)
      ) {
        keptNotEligible += 1;
        continue;
      }

      // Précontrôle : aucun fichier partagé, aucun abonnement payant.
      const shared = await findSharedStorageIds(ctx, fresh._id);
      if (shared.length > 0) {
        skippedSharedStorage += 1;
        continue;
      }
      if (await hasSubscription(ctx, fresh._id)) {
        skippedFinancialRecords += 1;
        continue;
      }

      eligible += 1;
      if (args.dryRun) continue;
      if (deleted >= limit) {
        // Lot plein. La page est quand même EXAMINÉE en entier : le curseur
        // reste exact et aucun candidat n'est sauté. Ces comptes restent en
        // place et seront repris au passage suivant.
        stoppedAtBatchLimit = true;
        continue;
      }

      // Contrôle FINAL, immédiatement avant la suppression : type et date
      // sont relus une seconde fois. La transaction Convex est sérialisable,
      // donc cette lecture est l'état committé, pas un cache.
      const final = await ctx.db.get(fresh._id);
      if (
        !final ||
        guestPurgeBlockReason(final) !== null ||
        !isInactivePastRetention(final.lastSeenAt, now)
      ) {
        keptNotEligible += 1;
        continue;
      }
      // Aucun try/catch : une erreur annule TOUTE la transaction (aucune
      // suppression partielle, aucun profil fantôme). Le Cron réessaiera.
      const result = await deleteGuestAccount(ctx, final._id, now);
      deleted += 1;
      sharedReferencesKept += result.sharedReferencesKept;
      anonymizedLogs += result.anonymizedLogs;
      queuedStorageDeletions += result.queuedStorageDeletions;
    }

    // Inventaire agrégé du dry-run — aucun identifiant, aucune adresse.
    let derivedGuests = 0;
    let classifiedGuests = 0;
    let unclassifiedGuests = 0;
    let demoAccounts = 0;
    let testAccounts = 0;
    let emailAccounts = 0;
    let indeterminate = 0;
    let guestsWithoutActivityDate = 0;
    let roleAccounts = 0;
    for (const user of snapshot) {
      const type = classifyAccount(user);
      if (type === "guest") {
        // Invité DÉRIVÉ : c'est une déduction d'inventaire, jamais une
        // confirmation. `classifiedGuests` compte le type réellement
        // persisté ; `unclassifiedGuests` compte le type absent. La somme
        // des deux vaut toujours `derivedGuests`.
        derivedGuests += 1;
        if (user.accountType === "guest") classifiedGuests += 1;
        else unclassifiedGuests += 1;
        if (typeof user.lastSeenAt !== "number") guestsWithoutActivityDate += 1;
      } else if (type === "demo") {
        demoAccounts += 1;
      } else if (type === "test") {
        testAccounts += 1;
      } else if (type === "email") {
        emailAccounts += 1;
      } else if (type === "staff") {
        roleAccounts += 1;
      } else {
        indeterminate += 1;
      }
    }

    const inventoryScanned = snapshot.length;
    const inventoryTruncated = inventoryRows.length > MAX_SNAPSHOT;
    const candidateScanned = page.page.length;
    const candidateScanTruncated = !page.isDone;
    // Lot plein : la page sera relue au passage suivant. Sinon la page est
    // épuisée et le curseur avance (ou repart de zéro en fin de parcours).
    const nextCandidateCursor = stoppedAtBatchLimit
      ? startCursor
      : page.isDone
        ? null
        : page.continueCursor;
    // `truncated` reste le drapeau d'ancien format : il ne distingue plus
    // l'inventaire de la fenêtre de candidats. Les trois champs explicites
    // le remplacent.
    const truncated =
      inventoryTruncated || candidateScanTruncated || stoppedAtBatchLimit;

    // UN SEUL objet pour le journal et pour le retour : les deux ne peuvent
    // plus diverger. Le journal ajoute seulement ses horodatages.
    const report = {
      dryRun: args.dryRun,
      retentionDays: GUEST_INACTIVITY_DAYS,
      cutoff,
      // ── Champs historiques (compatibilité des anciens rapports) ──
      scanned: inventoryScanned,
      candidates: candidateScanned,
      truncated,
      guestsConfirmed: derivedGuests, // DÉPRÉCIÉ : alias de derivedGuests
      // ── Inventaire (fenêtre bornée, jamais un total) ──
      inventoryScanned,
      inventoryLimit: MAX_SNAPSHOT,
      inventoryTruncated,
      derivedGuests,
      classifiedGuests,
      unclassifiedGuests,
      demoAccounts,
      testAccounts,
      emailAccounts,
      roleAccounts,
      indeterminate,
      guestsWithoutActivityDate,
      // ── Fenêtre de candidats ──
      candidateScanned,
      candidateScanLimit,
      candidateScanTruncated,
      stoppedAtBatchLimit,
      resumed,
      cursorRejected,
      candidateScanCutoff: scanCutoff,
      // Métadonnée pseudonyme : ne jamais l'afficher telle quelle dans un
      // rapport public. Voir le commentaire de `isInvalidCursorError`.
      nextCandidateCursor,
      // Éligibles observés mais NON supprimés ce passage (lot plein ou
      // relecture finale négative). En dry-run, rien n'est différé.
      deferredToNextRun: args.dryRun ? 0 : Math.max(eligible - deleted, 0),
      eligible,
      deleted,
      keptNotEligible,
      skippedSharedStorage,
      skippedFinancialRecords,
      sharedReferencesKept,
      anonymizedLogs,
      queuedStorageDeletions,
    };

    await ctx.db.insert("guestCleanupRuns", {
      ...report,
      startedAt: now,
      finishedAt: Date.now(),
      nextCandidateCursor: report.nextCandidateCursor ?? undefined,
      nextCandidateCutoff:
        report.nextCandidateCursor === null ? undefined : scanCutoff,
    });

    return report;
  },
  returns: v.object({
    dryRun: v.boolean(),
    retentionDays: v.number(),
    cutoff: v.number(),
    // ── Champs historiques (compatibilité) ──
    scanned: v.number(),
    candidates: v.number(),
    truncated: v.boolean(),
    guestsConfirmed: v.number(),
    // ── Inventaire (fenêtre bornée) ──
    inventoryScanned: v.number(),
    inventoryLimit: v.number(),
    inventoryTruncated: v.boolean(),
    derivedGuests: v.number(),
    classifiedGuests: v.number(),
    unclassifiedGuests: v.number(),
    demoAccounts: v.number(),
    testAccounts: v.number(),
    roleAccounts: v.number(),
    emailAccounts: v.number(),
    indeterminate: v.number(),
    guestsWithoutActivityDate: v.number(),
    // ── Fenêtre de candidats ──
    candidateScanned: v.number(),
    candidateScanLimit: v.number(),
    candidateScanTruncated: v.boolean(),
    stoppedAtBatchLimit: v.boolean(),
    resumed: v.boolean(),
    cursorRejected: v.boolean(),
    candidateScanCutoff: v.number(),
    nextCandidateCursor: v.union(v.string(), v.null()),
    deferredToNextRun: v.number(),
    eligible: v.number(),
    deleted: v.number(),
    keptNotEligible: v.number(),
    skippedSharedStorage: v.number(),
    skippedFinancialRecords: v.number(),
    sharedReferencesKept: v.number(),
    anonymizedLogs: v.number(),
    queuedStorageDeletions: v.number(),
  }),
});

/**
 * CLASSEMENT DES INVITÉS HISTORIQUES — outil d'EXPLOITATION, jamais un
 * parcours client.
 *
 * `touchActivity` ne peut classer qu'un invité qui revient. Un invité
 * inactif depuis 28 jours ne revient pas : sans cet outil, le type reste
 * absent et la purge ne le voit jamais. La mutation écrit UNIQUEMENT
 * `accountType: "guest"` sur des comptes non ambigus :
 * - pas de type écrit, pas de rôle, pas d'e-mail, pas de vérification ;
 * - `isAnonymous === true`.
 *
 * ATTENTION : un compte de démonstration NON MARQUÉ est indiscernable
 * d'un invité par ses seuls champs. L'exploitant doit poser
 * `isDemo: true` (ou `accountType: "demo"`) AVANT de lancer le mode
 * actif. Sinon la démo serait classée invitée.
 *
 * Par défaut : DRY-RUN. Le mode actif exige le jeton
 * `classer-invites-historiques`. Pagination par curseur : un passage est
 * borné, la suite se traite avec `cursor`.
 */
export const classifyLegacyGuests = internalMutation({
  args: {
    dryRun: v.boolean(),
    limit: v.optional(v.number()),
    cursor: v.optional(v.string()),
    confirm: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(
      Math.max(Math.trunc(args.limit ?? MAX_PURGE_BATCH), 1),
      MAX_PURGE_BATCH,
    );
    if (!args.dryRun && args.confirm !== CLASSIFICATION_CONFIRMATION) {
      throw new Error("guest_classification_confirmation_required");
    }

    const page = await ctx.db.query("users").paginate({
      numItems: limit,
      cursor: args.cursor ?? null,
    });

    let candidates = 0;
    let classified = 0;
    let demoExcluded = 0;
    let roleExcluded = 0;
    let emailExcluded = 0;
    let contradictory = 0;

    for (const user of page.page) {
      if (user.isDemo === true || user.accountType === "demo") {
        demoExcluded += 1;
        continue;
      }
      // Un type déjà écrit est une décision humaine : on n'y touche pas.
      if (user.accountType !== undefined) continue;
      if (user.role !== undefined) {
        roleExcluded += 1;
        continue;
      }
      if (hasEmailIdentity(user)) {
        emailExcluded += 1;
        continue;
      }
      if (user.isAnonymous !== true) {
        contradictory += 1;
        continue;
      }
      candidates += 1;
      if (args.dryRun) continue;
      await ctx.db.patch(user._id, { accountType: "guest" });
      classified += 1;
    }

    return {
      dryRun: args.dryRun,
      scanned: page.page.length,
      candidates,
      classified,
      demoExcluded,
      roleExcluded,
      emailExcluded,
      contradictory,
      cursor: page.continueCursor,
      isDone: page.isDone,
    };
  },
  returns: v.object({
    dryRun: v.boolean(),
    scanned: v.number(),
    candidates: v.number(),
    classified: v.number(),
    demoExcluded: v.number(),
    roleExcluded: v.number(),
    emailExcluded: v.number(),
    contradictory: v.number(),
    cursor: v.string(),
    isDone: v.boolean(),
  }),
});

/**
 * Suppression DIFFÉRÉE des fichiers. Une suppression de blob n'est pas
 * atomique avec la transaction du compte : elle est donc inscrite dans
 * `storageDeletions` pendant la transaction, puis traitée ici.
 *
 * Idempotent : un fichier déjà absent est marqué `done` sans erreur ; un
 * second passage ne retraite pas une ligne terminée. Traçable : chaque
 * ligne garde la date de demande, la date de fin et le compte d'origine.
 */
export const processStorageDeletions = internalMutation({
  args: {
    limit: v.optional(v.number()),
    now: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const limit = Math.min(
      Math.max(Math.trunc(args.limit ?? MAX_STORAGE_DELETIONS), 1),
      MAX_STORAGE_DELETIONS,
    );
    const pending = await ctx.db
      .query("storageDeletions")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(limit + 1);
    const batch = pending.slice(0, limit);

    let completed = 0;
    for (const row of batch) {
      // `getUrl` renvoie null pour un blob déjà absent. Sans ce contrôle,
      // `delete` LÈVE « Delete on non-existent doc » et la ligne resterait
      // `pending` pour toujours, bloquant toute la file derrière elle.
      const url = await ctx.storage.getUrl(row.storageId);
      if (url !== null) await ctx.storage.delete(row.storageId);
      // La référence au compte disparaît avec la fin du traitement : aucun
      // identifiant personnel ne survit à la suppression du fichier.
      await ctx.db.patch(row._id, {
        status: "done",
        completedAt: now,
        userId: undefined,
      });
      completed += 1;
    }

    return {
      processed: batch.length,
      completed,
      truncated: pending.length > limit,
    };
  },
  returns: v.object({
    processed: v.number(),
    completed: v.number(),
    truncated: v.boolean(),
  }),
});
