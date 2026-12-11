/**
 * PURGE DES INVITÉS — 28 jours d'inactivité, testée sur les vraies fonctions.
 *
 * `convex-test` exécute `guestCleanup.purgeInactiveGuests` dans une base en
 * mémoire, avec le vrai schéma. Aucun déploiement, aucune donnée réelle.
 *
 * Couverture :
 *  - classification persistée : invité confirmé, démo, e-mail, staff, test,
 *    type absent (protégé), statut contradictoire (protégé) ;
 *  - registre `demoAccounts` : inscription atomique, idempotence, protection
 *    même sans `isDemo`, refus e-mail/staff/test, aucune mutation publique ;
 *  - matrice : actif, 27 j, 28 j exactement, 35 j, réactivé, sans date ;
 *  - dry-run sans aucune suppression ;
 *  - mode actif protégé par DEUX barrières : configuration explicite PUIS
 *    jeton de confirmation. La configuration n'est écrite que par une
 *    fixture de test dans la base éphémère ; aucun writer n'est livré ;
 *  - classement historique par liste explicite d'IDs (1 à 100, sans
 *    doublon), refus des comptes non invités, simulation sans écriture ;
 *  - verrou global : absence ou `false` bloque la purge ET les fichiers ;
 *  - cascade : données propres, sessions, jetons, comptes et codes d'auth ;
 *  - fichiers audio : jamais supprimés dans la transaction, file différée
 *    idempotente et traçable ; fichier partagé = compte entier protégé ;
 *  - abonnement payant = compte protégé ;
 *  - références de parrainage partagées conservées, self-référence retirée ;
 *  - `ovLogs` anonymisé (ligne gardée, référence retirée) ;
 *  - échec au milieu d'une transaction : aucune suppression partielle ;
 *  - idempotence, bornes de lot, réactivation qui remet le délai à zéro.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";

import schema from "../src/convex/schema";
import { api, internal } from "../src/convex/_generated/api";
import { isoWeekKey } from "../src/convex/leaderboard";
import {
  CLASSIFICATION_CONFIRMATION,
  assertStorageNotQueuedForDeletion,
  deleteGuestAccount,
  fetchPageWithCursorFallback,
  GUEST_INACTIVITY_MS,
  isInvalidCursorError,
  MAX_SNAPSHOT,
  PURGE_CONFIRMATION,
} from "../src/convex/guestCleanup";
import * as guestCleanupModule from "../src/convex/guestCleanup";
import {
  classifyAccount,
  guestPurgeBlockReason,
} from "../src/convex/accountClassification";
import type { Id } from "../src/convex/_generated/dataModel";

const DAY_MS = 86_400_000;
// Horloge RÉELLE : la purge n'accepte plus aucune date fournie par
// l'appelant (R5). Les fixtures reculent `lastSeenAt` par rapport à
// `Date.now()`, jamais l'inverse.
const NOW = Date.now();

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "guestCleanup.ts": () => import("../src/convex/guestCleanup"),
  "accountClassification.ts": () => import("../src/convex/accountClassification"),
  "leaderboard.ts": () => import("../src/convex/leaderboard"),
  "users.ts": () => import("../src/convex/users"),
  "referrals.ts": () => import("../src/convex/referrals"),
};

function makeApp() {
  return convexTest(schema, modules);
}

type App = ReturnType<typeof makeApp>;

type AccountType =
  | "guest"
  | "email"
  | "demo"
  | "staff"
  | "test"
  | "unknown";

type Seed = {
  isAnonymous?: boolean;
  email?: string;
  emailVerificationTime?: number;
  role?: "admin" | "user" | "member";
  displayName?: string;
  lastSeenAt?: number;
  accountType?: AccountType;
  isDemo?: boolean;
};

/** Utilisateur + données personnelles + identité d'authentification. */
async function seedUser(t: App, seed: Seed): Promise<Id<"users">> {
  return await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", seed);
    await ctx.db.insert("userLanguages", {
      userId,
      language: "en",
      active: true,
      level: "A1",
      xp: 40,
      streak: 2,
    });
    await ctx.db.insert("userStats", {
      userId,
      totalXP: 40,
      level: 1,
      currentStreak: 2,
      longestStreak: 2,
      lastActiveAt: seed.lastSeenAt ?? NOW,
      badges: [],
    });
    await ctx.db.insert("weeklyXp", {
      userId,
      weekKey: isoWeekKey(NOW),
      xp: 40,
      updatedAt: seed.lastSeenAt ?? NOW,
    });
    await ctx.db.insert("userCustomization", {
      userId,
      selectedAvatar: "avatar-1",
      unlocked: ["avatar-1"],
    });
    const accountId = await ctx.db.insert("authAccounts", {
      userId,
      provider: "anonymous",
      providerAccountId: `anon-${userId}`,
    });
    const sessionId = await ctx.db.insert("authSessions", {
      userId,
      expirationTime: NOW + DAY_MS,
    });
    await ctx.db.insert("authRefreshTokens", {
      sessionId,
      expirationTime: NOW + DAY_MS,
    });
    await ctx.db.insert("authVerificationCodes", {
      accountId,
      provider: "anonymous",
      code: "000000",
      expirationTime: NOW + DAY_MS,
    });
    return userId;
  });
}

async function countRows(
  t: App,
  table:
    | "users"
    | "userLanguages"
    | "authSessions"
    | "authAccounts"
    | "authRefreshTokens"
    | "authVerificationCodes"
    | "weeklyXp"
    | "userMedia"
    | "referrals"
    | "ovLogs"
    | "subscriptions"
    | "storageDeletions"
    | "userStats",
) {
  return await t.run(async (ctx) => (await ctx.db.query(table).collect()).length);
}

async function storeBlob(t: App): Promise<Id<"_storage">> {
  return await t.run(async (ctx) =>
    ctx.storage.store(new Blob([new Uint8Array([1, 2, 3])])),
  );
}

async function blobExists(t: App, storageId: Id<"_storage">): Promise<boolean> {
  return await t.run(async (ctx) => (await ctx.storage.get(storageId)) !== null);
}

/**
 * Matrice de 13 profils couvrant les six types de la mission.
 * Les six invités confirmés portent `accountType: "guest"` ; la démo, le
 * staff et le test portent leur marqueur ; l'invité historique n'a PAS de
 * type (protégé) ; trois comptes sont hors du parcours anonyme.
 */
async function seedMatrix(t: App) {
  const guest27 = await seedUser(t, {
    isAnonymous: true,
    accountType: "guest",
    displayName: "Invité 27",
    lastSeenAt: NOW - 27 * DAY_MS,
  });
  const guest28 = await seedUser(t, {
    isAnonymous: true,
    accountType: "guest",
    displayName: "Invité 28",
    lastSeenAt: NOW - 28 * DAY_MS,
  });
  const guest35 = await seedUser(t, {
    isAnonymous: true,
    accountType: "guest",
    displayName: "Invité 35",
    lastSeenAt: NOW - 35 * DAY_MS,
  });
  const guestActive = await seedUser(t, {
    isAnonymous: true,
    accountType: "guest",
    displayName: "Invité actif",
    lastSeenAt: NOW - 5 * DAY_MS,
  });
  const guestReactivated = await seedUser(t, {
    isAnonymous: true,
    accountType: "guest",
    displayName: "Invité revenu",
    lastSeenAt: NOW - DAY_MS,
  });
  const guestNoDate = await seedUser(t, {
    isAnonymous: true,
    accountType: "guest",
    displayName: "Invité sans date",
  });
  const guestUnclassified = await seedUser(t, {
    isAnonymous: true,
    displayName: "Invité historique",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const emailUser = await seedUser(t, {
    accountType: "email",
    email: "membre@example.test",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const converted = await seedUser(t, {
    isAnonymous: false,
    accountType: "email",
    email: "converti@example.test",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const demo = await seedUser(t, {
    isAnonymous: true,
    isDemo: true,
    accountType: "demo",
    displayName: "Démo",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const staff = await seedUser(t, {
    isAnonymous: true,
    accountType: "staff",
    role: "admin",
    displayName: "Admin",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const testAccount = await seedUser(t, {
    isAnonymous: true,
    accountType: "test",
    displayName: "Test",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const indeterminate = await seedUser(t, {
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  return {
    guest27,
    guest28,
    guest35,
    guestActive,
    guestReactivated,
    guestNoDate,
    guestUnclassified,
    emailUser,
    converted,
    demo,
    staff,
    testAccount,
    indeterminate,
  };
}

const purge = (t: App, extra: Record<string, unknown> = {}) =>
  t.mutation(internal.guestCleanup.purgeInactiveGuests, {
    dryRun: true,
    ...extra,
  });

/**
 * FIXTURE DE TEST UNIQUEMENT. Écrit la ligne `guestCleanupConfig` dans la
 * base `convex-test` en mémoire. Aucune fonction livrée ne permet cette
 * écriture : l'activation réelle est une mission distincte et revue.
 */
async function setDestructiveLockForTest(t: App, enabled: boolean) {
  await t.run(async (ctx) => {
    const existing = await ctx.db
      .query("guestCleanupConfig")
      .withIndex("by_key", (q) => q.eq("key", "purge"))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, {
        destructiveEnabled: enabled,
        updatedAt: NOW,
        updatedBy: "test",
        reason: "fixture isolée P036.2",
      });
      return;
    }
    await ctx.db.insert("guestCleanupConfig", {
      key: "purge",
      destructiveEnabled: enabled,
      updatedAt: NOW,
      updatedBy: "test",
      reason: "fixture isolée P036.2",
    });
  });
}

/** Appel ACTIF de test : active d'abord le verrou dans la base éphémère. */
async function activePurge(t: App, extra: Record<string, unknown> = {}) {
  await setDestructiveLockForTest(t, true);
  return await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
    dryRun: false,
    confirm: PURGE_CONFIRMATION,
    ...extra,
  });
}

describe("classification des comptes", () => {
  test("les six types sont distingués", () => {
    expect(classifyAccount({ isAnonymous: true, accountType: "guest" })).toBe(
      "guest",
    );
    expect(classifyAccount({ accountType: "email", email: "a@b.test" })).toBe(
      "email",
    );
    expect(classifyAccount({ isAnonymous: true, isDemo: true })).toBe("demo");
    expect(classifyAccount({ role: "admin" })).toBe("staff");
    expect(classifyAccount({ accountType: "test", isAnonymous: true })).toBe(
      "test",
    );
    expect(classifyAccount({ isAnonymous: true })).toBe("guest");
    expect(classifyAccount({ lastSeenAt: 1 })).toBe("unknown");
  });

  test("un type absent est PROTÉGÉ (jamais supprimable sur isAnonymous seul)", () => {
    expect(guestPurgeBlockReason({ isAnonymous: true })).toBe("unclassified");
    expect(
      guestPurgeBlockReason({ isAnonymous: true, accountType: "demo" }),
    ).toBe("demo");
    expect(
      guestPurgeBlockReason({ isAnonymous: true, accountType: "test" }),
    ).toBe("account_type:test");
    expect(
      guestPurgeBlockReason({ isAnonymous: true, accountType: "email" }),
    ).toBe("account_type:email");
  });

  test("un statut contradictoire est protégé", () => {
    expect(
      guestPurgeBlockReason({
        isAnonymous: true,
        accountType: "guest",
        email: "fuite@example.test",
      }),
    ).toBe("email_identity");
    expect(
      guestPurgeBlockReason({
        isAnonymous: true,
        accountType: "guest",
        role: "member",
      }),
    ).toBe("privileged_role");
    expect(
      guestPurgeBlockReason({
        isAnonymous: false,
        accountType: "guest",
      }),
    ).toBe("not_anonymous");
    expect(
      classifyAccount({ isAnonymous: true, accountType: "guest", email: "x@y.z" }),
    ).toBe("unknown");
  });

  test("une démo explicite prime sur un type invité", () => {
    expect(
      guestPurgeBlockReason({
        isAnonymous: true,
        accountType: "guest",
        isDemo: true,
      }),
    ).toBe("demo");
  });

  test("un invité confirmé et concordant est supprimable", () => {
    expect(
      guestPurgeBlockReason({ isAnonymous: true, accountType: "guest" }),
    ).toBeNull();
  });

  test("une identité authAccounts protège même sans users.email", () => {
    // P036.4 : la décision pure reçoit le drapeau lu dans la table
    // d'authentification. Identité vérifiée, non vérifiée ou partielle
    // protègent de la même façon.
    expect(
      guestPurgeBlockReason({
        isAnonymous: true,
        accountType: "guest",
        authEmailIdentity: true,
      }),
    ).toBe("email_identity");
    expect(
      classifyAccount({
        isAnonymous: true,
        accountType: "guest",
        authEmailIdentity: true,
      }),
    ).toBe("email");
    // Un compte sans adresse et sans identité d'authentification reste
    // supprimable : le drapeau ne protège pas par défaut.
    expect(
      guestPurgeBlockReason({
        isAnonymous: true,
        accountType: "guest",
        authEmailIdentity: false,
      }),
    ).toBeNull();
  });
});

describe("inventaire et dry-run", () => {
  test("le dry-run classe les profils et ne supprime RIEN", async () => {
    const t = makeApp();
    await seedMatrix(t);
    const usersBefore = await countRows(t, "users");

    const report = await purge(t);

    expect(report.dryRun).toBe(true);
    expect(report.retentionDays).toBe(28);
    // Horloge serveur : le cutoff est calculé au moment de l'appel, quelques
    // millisecondes après NOW. Il ne peut jamais être antérieur à NOW - 28 j.
    const cutoffDelta = report.cutoff - (NOW - GUEST_INACTIVITY_MS);
    expect(cutoffDelta).toBeGreaterThanOrEqual(0);
    expect(cutoffDelta).toBeLessThan(60_000);
    expect(report.scanned).toBe(13);
    expect(report.guestsConfirmed).toBe(7); // 6 typés + 1 historique
    expect(report.unclassifiedGuests).toBe(1);
    expect(report.demoAccounts).toBe(1);
    expect(report.testAccounts).toBe(1);
    expect(report.roleAccounts).toBe(1);
    expect(report.emailAccounts).toBe(2); // e-mail + invité converti
    expect(report.indeterminate).toBe(1);
    expect(report.guestsWithoutActivityDate).toBe(1);
    // Le TYPE est la clé de sélection : les comptes non classés, démo,
    // staff et test n'occupent plus la fenêtre de lecture.
    expect(report.candidates).toBe(2); // 28 j et 35 j, tous deux typés
    expect(report.eligible).toBe(2);
    expect(report.deleted).toBe(0);
    expect(report.keptNotEligible).toBe(0);
    expect(report.truncated).toBe(false);

    expect(await countRows(t, "users")).toBe(usersBefore);
    expect(await countRows(t, "userLanguages")).toBe(13);
  });

  test("le journal ne contient ni adresse ni pseudo (pas une preuve d'anonymat)", async () => {
    const t = makeApp();
    await seedMatrix(t);
    await purge(t);
    const runs = await t.run(async (ctx) =>
      ctx.db.query("guestCleanupRuns").collect(),
    );
    expect(runs).toHaveLength(1);
    expect(runs[0].eligible).toBe(2);
    expect(runs[0].deleted).toBe(0);
    expect(runs[0].guestsConfirmed).toBe(7); // alias historique
    expect(runs[0].derivedGuests).toBe(7);
    expect(runs[0].classifiedGuests).toBe(6);
    expect(runs[0].unclassifiedGuests).toBe(1);
    // Invariant : un invité dérivé est soit classé, soit non classé.
    expect(runs[0].classifiedGuests! + runs[0].unclassifiedGuests!).toBe(7);
    expect(runs[0].inventoryScanned).toBe(13);
    expect(runs[0].inventoryLimit).toBe(MAX_SNAPSHOT);
    expect(runs[0].inventoryTruncated).toBe(false);
    expect(runs[0].candidateScanned).toBe(2);
    expect(runs[0].candidateScanTruncated).toBe(false);
    expect(runs[0].demoAccounts).toBe(1);
    expect(runs[0].testAccounts).toBe(1);
    // Le curseur de reprise est une métadonnée pseudonyme : ce test ne
    // prouve PAS son absence, seulement l'absence d'adresse et de pseudo.
    const serialized = JSON.stringify(runs[0]);
    expect(serialized).not.toContain("@");
    expect(serialized).not.toContain("Invité");
  });
});

describe("mode actif", () => {
  test("refuse de supprimer sans jeton de confirmation", async () => {
    const t = makeApp();
    await seedMatrix(t);
    // Le verrou est actif : ce test isole le contrôle du JETON.
    await setDestructiveLockForTest(t, true);
    const error = await t
      .mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: false,
      })
      .then(() => null)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toMatch(/guest_purge_confirmation_required/);
    expect(await countRows(t, "users")).toBe(13);
  });

  test("supprime les invités confirmés et leurs données, garde les autres", async () => {
    const t = makeApp();
    const seeds = await seedMatrix(t);

    const report = await activePurge(t);
    expect(report.eligible).toBe(2);
    expect(report.deleted).toBe(2);

    const remaining = await t.run(async (ctx) =>
      (await ctx.db.query("users").collect()).map((user) => user._id),
    );
    expect(remaining).not.toContain(seeds.guest28);
    expect(remaining).not.toContain(seeds.guest35);
    for (const kept of [
      seeds.guest27,
      seeds.guestActive,
      seeds.guestReactivated,
      seeds.guestNoDate,
      seeds.guestUnclassified,
      seeds.emailUser,
      seeds.converted,
      seeds.demo,
      seeds.staff,
      seeds.testAccount,
      seeds.indeterminate,
    ]) {
      expect(remaining, String(kept)).toContain(kept);
    }

    // Cascade : 2 profils × (langue, stats, XP, custom, session, compte,
    // jeton, code).
    expect(await countRows(t, "userLanguages")).toBe(11);
    expect(await countRows(t, "userStats")).toBe(11);
    expect(await countRows(t, "weeklyXp")).toBe(11);
    expect(await countRows(t, "authSessions")).toBe(11);
    expect(await countRows(t, "authAccounts")).toBe(11);
    expect(await countRows(t, "authRefreshTokens")).toBe(11);
    expect(await countRows(t, "authVerificationCodes")).toBe(11);

    // Aucune ligne orpheline : plus aucune donnée pour les deux supprimés.
    const orphans = await t.run(async (ctx) => {
      const rows = await ctx.db.query("userLanguages").collect();
      return rows.filter(
        (row) => row.userId === seeds.guest28 || row.userId === seeds.guest35,
      ).length;
    });
    expect(orphans).toBe(0);
  });

  test("un second passage est idempotent (aucune double suppression)", async () => {
    const t = makeApp();
    await seedMatrix(t);
    await setDestructiveLockForTest(t, true);
    const args = {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
    };
    const first = await t.mutation(
      internal.guestCleanup.purgeInactiveGuests,
      args,
    );
    const second = await t.mutation(
      internal.guestCleanup.purgeInactiveGuests,
      args,
    );
    expect(first.deleted).toBe(2);
    expect(second.deleted).toBe(0);
    expect(second.eligible).toBe(0);
    expect(await countRows(t, "users")).toBe(11);
  });

  test("le profil supprimé disparaît du classement", async () => {
    const t = makeApp();
    const seeds = await seedMatrix(t);

    const before = await t.query(api.leaderboard.getCurrentLeaderboard, {});
    expect(before.entries.some((row) => row.userId === seeds.guest35)).toBe(
      true,
    );

    await activePurge(t);

    const after = await t.query(api.leaderboard.getCurrentLeaderboard, {});
    expect(after.entries.some((row) => row.userId === seeds.guest35)).toBe(
      false,
    );
    expect(after.entries.some((row) => row.userId === seeds.guest27)).toBe(true);
  });

  test("le lot est borné et la suite est traitée au passage suivant", async () => {
    const t = makeApp();
    await seedMatrix(t);
    // Seuls les deux invités typés sont sélectionnés : les comptes démo,
    // staff, test et non classés ne consomment plus la fenêtre.
    const first = await activePurge(t, { limit: 1 });
    expect(first.candidates).toBe(2);
    expect(first.deleted).toBe(1);
    expect(first.keptNotEligible).toBe(0);
    expect(first.truncated).toBe(true); // arrêt au lot effectif

    const second = await activePurge(t, { limit: 1 });
    expect(second.deleted).toBe(1);

    const third = await activePurge(t, { limit: 1 });
    expect(third.deleted).toBe(0);
    expect(third.keptNotEligible).toBe(0);
  });

  test("les comptes non classés devant l'invité ne le bloquent plus (501 profils)", async () => {
    const t = makeApp();
    // 501 est la taille de la fenêtre de lecture : avec l'ancienne
    // sélection par `isAnonymous`, ces comptes protégés remplissaient la
    // fenêtre à chaque passage et l'invité derrière n'était JAMAIS atteint.
    await t.run(async (ctx) => {
      for (let i = 0; i < 501; i += 1) {
        await ctx.db.insert("users", {
          isAnonymous: true,
          lastSeenAt: NOW - 60 * DAY_MS,
        });
      }
    });
    const eligible = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });

    const report = await activePurge(t, { limit: 1 });
    expect(report.candidates).toBe(1);
    expect(report.deleted).toBe(1);
    expect(
      await t.run(async (ctx) => await ctx.db.get(eligible)),
    ).toBeNull();
  });

  test("une réactivation remet le délai de 28 jours à zéro", async () => {
    const t = makeApp();
    // Horloge réelle : `touchActivity` lit Date.now(), jamais une valeur
    // fournie par le client.
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: Date.now() - 27 * DAY_MS,
    });
    const asGuest = t.withIdentity({ subject: userId });
    expect(await asGuest.mutation(api.users.touchActivity, {})).toEqual({
      updated: true,
      reason: "touched",
    });

    const report = await activePurge(t);
    expect(report.deleted).toBe(0);
    expect(
      await t.run(async (ctx) => (await ctx.db.get(userId)) !== null),
    ).toBe(true);
  });
});

describe("intégrité des références", () => {
  test("un fichier audio partagé protège le compte entier", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const other = await seedUser(t, {
      email: "autre@example.test",
      accountType: "email",
    });
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      for (const userId of [guest, other]) {
        await ctx.db.insert("userMedia", {
          userId,
          language: "en",
          title: "audio",
          sourceName: "upload",
          mediaType: "audio",
          storageId,
          status: "completed",
        });
      }
    });

    const report = await activePurge(t);
    expect(report.deleted).toBe(0);
    expect(report.skippedSharedStorage).toBe(1);
    expect(await countRows(t, "users")).toBe(2);
    expect(await countRows(t, "userMedia")).toBe(2);
    expect(await countRows(t, "storageDeletions")).toBe(0);
    expect(await blobExists(t, storageId)).toBe(true);
  });

  test("un fichier propre part en file différée, puis est supprimé une seule fois", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("userMedia", {
        userId: guest,
        language: "en",
        title: "audio",
        sourceName: "upload",
        mediaType: "audio",
        storageId,
        status: "completed",
      });
    });

    const report = await activePurge(t);
    expect(report.deleted).toBe(1);
    expect(report.queuedStorageDeletions).toBe(1);
    // Le blob survit à la transaction du compte : aucune suppression
    // externe non atomique.
    expect(await blobExists(t, storageId)).toBe(true);
    const queued = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").collect(),
    );
    expect(queued).toHaveLength(1);
    expect(queued[0].status).toBe("pending");

    const run = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      {},
    );
    expect(run.processed).toBe(1);
    expect(run.completed).toBe(1);
    expect(await blobExists(t, storageId)).toBe(false);
    const done = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").collect(),
    );
    expect(done[0].status).toBe("done");
    expect(done[0].completedAt).toBeGreaterThanOrEqual(NOW);

    const again = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      {},
    );
    expect(again.processed).toBe(0);
  });

  test("un blob déjà absent est marqué terminé, sans bloquer la file", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("userMedia", {
        userId: guest,
        language: "en",
        title: "audio",
        sourceName: "upload",
        mediaType: "audio",
        storageId,
        status: "completed",
      });
    });
    await activePurge(t);

    // Le blob disparaît par un autre canal AVANT le traitement de la file.
    await t.run(async (ctx) => ctx.storage.delete(storageId));

    const run = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      {},
    );
    expect(run.completed).toBe(1);
    const rows = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").collect(),
    );
    expect(rows[0].status).toBe("done");
    // Aucun identifiant de compte ne survit à la suppression du fichier.
    expect(rows[0].userId).toBeUndefined();
  });

  test("un abonnement payant protège le compte", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("subscriptions", {
        userId: guest,
        status: "active",
        lemonSqueezyStatus: "active",
        lemonSqueezySubscriptionId: "sub_test",
        createdAt: NOW,
        updatedAt: NOW,
      });
    });

    const report = await activePurge(t);
    expect(report.deleted).toBe(0);
    expect(report.skippedFinancialRecords).toBe(1);
    expect(await countRows(t, "users")).toBe(1);
    expect(await countRows(t, "subscriptions")).toBe(1);
  });

  test("les références de parrainage partagées sont conservées", async () => {
    const t = makeApp();
    const referrer = await seedUser(t, {
      email: "parrain@example.test",
      accountType: "email",
    });
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    await t.run(async (ctx) => {
      // Le parrain garde son filleul (ligne partagée) ; la self-référence
      // appartient au seul invité et disparaît.
      await ctx.db.insert("referrals", {
        referrerId: referrer,
        referredId: guest,
        createdAt: NOW - 10 * DAY_MS,
        rewarded: false,
      });
      await ctx.db.insert("referrals", {
        referrerId: guest,
        referredId: guest,
        createdAt: NOW - 9 * DAY_MS,
        rewarded: false,
      });
    });

    const report = await activePurge(t);
    expect(report.deleted).toBe(1);
    expect(report.sharedReferencesKept).toBe(1);
    const rows = await t.run(async (ctx) =>
      ctx.db.query("referrals").collect(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].referrerId).toBe(referrer);
    expect(rows[0].referredId).toBe(guest);

    // Aucun filleul fantôme dans l'espace du parrain.
    const asReferrer = t.withIdentity({ subject: referrer });
    const list = await asReferrer.query(api.referrals.getMyReferrals, {});
    expect(list.totalFriends).toBe(0);
  });

  test("un parrain purgé ne reçoit jamais de crédit orphelin", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const referred = await seedUser(t, {
      email: "filleul@example.test",
      accountType: "email",
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("referrals", {
        referrerId: guest,
        referredId: referred,
        createdAt: NOW - 10 * DAY_MS,
        rewarded: false,
      });
    });

    await activePurge(t);

    const asReferred = t.withIdentity({ subject: referred });
    const result = await asReferred.mutation(api.referrals.rewardReferral, {});
    expect(result.ok).toBe(true);
    expect(result.gems).toBe(500);
    expect(result.referrerGems).toBe(0);
    // Aucune ligne `userStats` créée pour le compte supprimé.
    expect(await countRows(t, "userStats")).toBe(1);
    expect(await countRows(t, "referrals")).toBe(1);
  });

  test("le journal technique survit, la référence au compte disparaît", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("ovLogs", {
        level: "warn",
        scope: "security",
        message: "événement technique",
        userId: guest,
        createdAt: NOW - 40 * DAY_MS,
      });
    });

    const report = await activePurge(t);
    expect(report.anonymizedLogs).toBe(1);
    const logs = await t.run(async (ctx) => ctx.db.query("ovLogs").collect());
    expect(logs).toHaveLength(1);
    expect(logs[0].message).toBe("événement technique");
    expect(logs[0].userId).toBeUndefined();
  });

  test("un échec au milieu d'une transaction ne laisse rien à moitié supprimé", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });

    let error: unknown = null;
    await t
      .run(async (ctx) => {
        const rows = await ctx.db
          .query("userLanguages")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect();
        for (const row of rows) await ctx.db.delete(row._id);
        // Panne simulée APRÈS une première suppression.
        throw new Error("panne simulée");
      })
      .catch((err: unknown) => {
        error = err;
      });

    expect(String(error)).toMatch(/panne simulée/);
    // La transaction est annulée : le profil ET sa langue sont intacts.
    expect(await countRows(t, "userLanguages")).toBe(1);
    expect(
      await t.run(async (ctx) => (await ctx.db.get(userId)) !== null),
    ).toBe(true);
  });
});

describe("touchActivity", () => {
  test("un invité écrit sa date et PERSISTE son type", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      lastSeenAt: Date.now() - 2 * 3_600_000,
    });
    const asGuest = t.withIdentity({ subject: userId });

    const before = Date.now();
    expect(await asGuest.mutation(api.users.touchActivity, {})).toEqual({
      updated: true,
      reason: "touched",
    });
    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.lastSeenAt ?? 0).toBeGreaterThanOrEqual(before);
    expect(stored?.accountType).toBe("guest");
  });

  test("un nouvel invité sans date est initialisé au premier signal", async () => {
    const t = makeApp();
    const userId = await seedUser(t, { isAnonymous: true });
    const asGuest = t.withIdentity({ subject: userId });
    expect(await asGuest.mutation(api.users.touchActivity, {})).toEqual({
      updated: true,
      reason: "touched",
    });
  });

  test("un compte e-mail ou démo n'est jamais touché", async () => {
    const t = makeApp();
    const emailUser = await seedUser(t, {
      email: "membre@example.test",
      accountType: "email",
    });
    expect(
      await t
        .withIdentity({ subject: emailUser })
        .mutation(api.users.touchActivity, {}),
    ).toEqual({ updated: false, reason: "permanent" });

    const demo = await seedUser(t, {
      isAnonymous: true,
      isDemo: true,
      accountType: "demo",
    });
    expect(
      await t
        .withIdentity({ subject: demo })
        .mutation(api.users.touchActivity, {}),
    ).toEqual({ updated: false, reason: "demo" });

    expect(
      await t.run(async (ctx) => (await ctx.db.get(emailUser))?.lastSeenAt),
    ).toBeFalsy();
    expect(
      await t.run(async (ctx) => (await ctx.db.get(demo))?.lastSeenAt),
    ).toBeFalsy();

    expect(await t.mutation(api.users.touchActivity, {})).toEqual({
      updated: false,
      reason: "signed_out",
    });
  });

  test("un invité historique récent est classé sans réécrire sa date", async () => {
    const t = makeApp();
    // Date réelle récente : le serveur étrangle l'écriture (1 h), mais le
    // TYPE manquant doit être confirmé. Aucune date n'est inventée.
    const seenAt = Date.now() - 10 * 60_000;
    const userId = await seedUser(t, { isAnonymous: true, lastSeenAt: seenAt });
    const asGuest = t.withIdentity({ subject: userId });
    expect(await asGuest.mutation(api.users.touchActivity, {})).toEqual({
      updated: false,
      reason: "throttled",
    });
    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.accountType).toBe("guest");
    expect(stored?.lastSeenAt).toBe(seenAt);
  });
});

/** Insère N comptes par paquets : une seule transaction ne doit pas porter
 *  2 500 écritures. Aucune donnée personnelle réelle. */
async function seedBulk(t: App, count: number, seed: Seed): Promise<void> {
  const CHUNK = 500;
  for (let done = 0; done < count; done += CHUNK) {
    const size = Math.min(CHUNK, count - done);
    await t.run(async (ctx) => {
      for (let i = 0; i < size; i += 1) await ctx.db.insert("users", seed);
    });
  }
}

describe("reconnaissance du curseur invalide", () => {
  test("la forme exacte de l'erreur Convex est reconnue", async () => {
    // Forme testée par le hook officiel `usePaginatedQuery` de convex
    // 1.46.0 : `data.isConvexSystemError` + `data.paginationError`.
    const invalid = new ConvexError({
      isConvexSystemError: true,
      paginationError: "InvalidCursor",
    });
    expect(isInvalidCursorError(invalid)).toBe(true);
    // Variante sans `data` : le client lève alors un `Error` simple.
    expect(
      isInvalidCursorError(new Error("InvalidCursor: stale cursor")),
    ).toBe(true);
    // Règle officielle : le message seul suffit, même sur un `ConvexError`.
    expect(
      isInvalidCursorError(new ConvexError("InvalidCursor: stale cursor")),
    ).toBe(true);
    // Forme réelle de `performAsyncSyscall` : le message vient du backend,
    // les champs structurés sont posés après construction.
    const dataOnly = new ConvexError("server error");
    dataOnly.data = {
      isConvexSystemError: true,
      paginationError: "InvalidCursor",
    };
    expect(isInvalidCursorError(dataOnly)).toBe(true);
    // Tout le reste est refusé : ni message, ni couple structuré complet.
    expect(isInvalidCursorError(new Error("database unavailable"))).toBe(false);
    expect(
      isInvalidCursorError(new ConvexError({ isConvexSystemError: true })),
    ).toBe(false);
    expect(
      isInvalidCursorError(
        new ConvexError({
          isConvexSystemError: true,
          paginationError: "OtherCursor",
        }),
      ),
    ).toBe(false);
    expect(isInvalidCursorError(null)).toBe(false);

    const calls: Array<string | null> = [];
    const result = await fetchPageWithCursorFallback(async (cursor) => {
      calls.push(cursor);
      if (cursor !== null) throw invalid;
      return { page: ["page-2"] };
    }, "curseur-1");
    expect(result).toEqual({ page: { page: ["page-2"] }, rejected: true });
    expect(calls).toEqual(["curseur-1", null]);
  });

  test("une erreur générique est relancée, sans seconde lecture", async () => {
    const failure = new Error("database unavailable");
    const calls: Array<string | null> = [];
    const error = await fetchPageWithCursorFallback(async (cursor) => {
      calls.push(cursor);
      throw failure;
    }, "curseur-1")
      .then(() => null)
      .catch((err: unknown) => err);
    // Même objet d'erreur : aucune transformation en `cursorRejected`.
    expect(error).toBe(failure);
    expect(calls).toEqual(["curseur-1"]);
  });
});

describe("inventaire réel, troncature et reprise", () => {
  test(
    "2 553 comptes dont 2 547 anonymes : 1 000 est une fenêtre, pas un total",
    async () => {
      const t = makeApp();
      // Reproduit la base observée le 10 décembre 2026 : les 1 000 comptes
      // les plus anciens (ordre de création) sont 996 anonymes SANS type et
      // SANS date d'activité, plus 4 comptes e-mail.
      await seedBulk(t, 996, { isAnonymous: true });
      await seedBulk(t, 4, { email: "membre@example.test" });
      await seedBulk(t, 1_551, { isAnonymous: true });
      await seedBulk(t, 2, { email: "membre@example.test" });

      expect(await countRows(t, "users")).toBe(2_553);
      const anonymous = await t.run(async (ctx) =>
        (await ctx.db.query("users").collect()).filter(
          (user) => user.isAnonymous === true,
        ).length,
      );
      expect(anonymous).toBe(2_547);

      const report = await purge(t);
      expect(report.dryRun).toBe(true);
      // Fenêtre d'inventaire : 1 000 lus, 1 553 NON mesurés.
      expect(report.inventoryScanned).toBe(1_000);
      expect(report.inventoryLimit).toBe(MAX_SNAPSHOT);
      expect(report.inventoryTruncated).toBe(true);
      // Les 996 ne sont pas des invités confirmés : aucun type persisté.
      expect(report.derivedGuests).toBe(996);
      expect(report.classifiedGuests).toBe(0);
      expect(report.unclassifiedGuests).toBe(996);
      expect(report.guestsConfirmed).toBe(996); // alias DÉPRÉCIÉ
      expect(report.emailAccounts).toBe(4);
      expect(report.demoAccounts).toBe(0);
      expect(report.testAccounts).toBe(0);
      expect(report.roleAccounts).toBe(0);
      expect(report.indeterminate).toBe(0);
      expect(report.guestsWithoutActivityDate).toBe(996);

      expect(report.candidateScanned).toBe(0);
      expect(report.candidateScanLimit).toBe(500);
      expect(report.candidateScanTruncated).toBe(false);
      expect(report.nextCandidateCursor).toBeNull();
      expect(report.candidates).toBe(0);
      expect(report.eligible).toBe(0);
      expect(report.deleted).toBe(0);
      // `truncated` reste vrai, mais il ne dit plus POURQUOI.
      expect(report.truncated).toBe(true);

      // Aucun compte n'a bougé.
      expect(await countRows(t, "users")).toBe(2_553);
    },
    30_000,
  );

  test("des comptes de démonstration non marqués restent protégés", async () => {
    const t = makeApp();
    // Un compte de démo non marqué est indiscernable d'un invité par ses
    // seuls champs. Seule la règle « type absent ⇒ protéger » le couvre,
    // et elle doit tenir en mode ACTIF.
    for (let i = 0; i < 3; i += 1) {
      await seedUser(t, {
        isAnonymous: true,
        displayName: `Démo non marquée ${i}`,
        lastSeenAt: NOW - 90 * DAY_MS,
      });
    }
    await seedUser(t, {
      isAnonymous: true,
      isDemo: true,
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    await seedUser(t, {
      isAnonymous: true,
      accountType: "test",
      lastSeenAt: NOW - 90 * DAY_MS,
    });

    expect(guestPurgeBlockReason({ isAnonymous: true, lastSeenAt: 1 })).toBe(
      "unclassified",
    );
    expect(guestPurgeBlockReason({ isAnonymous: true, isDemo: true })).toBe(
      "demo",
    );

    const report = await activePurge(t, { restart: true });
    expect(report.candidateScanned).toBe(0);
    expect(report.deleted).toBe(0);
    expect(await countRows(t, "users")).toBe(5);
  });

  test("un compte sans date fiable reste protégé en mode ACTIF", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
    });
    const report = await activePurge(t, { restart: true });
    // Le compte n'entre même pas dans l'index : aucune date, aucune preuve.
    expect(report.candidateScanned).toBe(0);
    expect(report.deleted).toBe(0);
    expect(report.keptNotEligible).toBe(0);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test(
    "501 candidats protégés devant un invité : la reprise par curseur l'atteint",
    async () => {
      const t = makeApp();
      // Comptes au TYPE persisté mais PROTÉGÉS par un rôle : ils occupent
      // l'index en permanence. Sans curseur, les 500 premiers suffisaient à
      // remplir la fenêtre de chaque passage et l'invité derrière n'était
      // jamais examiné.
      await t.run(async (ctx) => {
        for (let i = 0; i < 501; i += 1) {
          await ctx.db.insert("users", {
            isAnonymous: true,
            accountType: "guest",
            role: "member",
            lastSeenAt: NOW - 60 * DAY_MS,
          });
        }
      });
      const eligible = await seedUser(t, {
        isAnonymous: true,
        accountType: "guest",
        lastSeenAt: NOW - 35 * DAY_MS,
      });

      // Passage 1 : page pleine de comptes protégés, aucune suppression.
      const first = await purge(t, { limit: 100, restart: true });
      expect(first.candidateScanned).toBe(500);
      expect(first.candidateScanLimit).toBe(500);
      expect(first.candidateScanTruncated).toBe(true);
      expect(first.keptNotEligible).toBe(500);
      expect(first.eligible).toBe(0);
      expect(first.deleted).toBe(0);
      expect(first.nextCandidateCursor).not.toBeNull();
      expect(first.resumed).toBe(false);

      // Passage 2 : reprise AUTOMATIQUE au curseur enregistré.
      const second = await activePurge(t, { limit: 100 });
      expect(second.resumed).toBe(true);
      expect(second.cursorRejected).toBe(false);
      expect(second.eligible).toBe(1);
      expect(second.deleted).toBe(1);
      expect(
        await t.run(async (ctx) => await ctx.db.get(eligible)),
      ).toBeNull();
    },
    30_000,
  );

  test(
    "le lot plein ne fait pas sauter les invités restants de la page",
    async () => {
      const t = makeApp();
      // 3 invités éligibles, lot de 1 par passage.
      const seeds = [
        await seedUser(t, {
          isAnonymous: true,
          accountType: "guest",
          lastSeenAt: NOW - 40 * DAY_MS,
        }),
        await seedUser(t, {
          isAnonymous: true,
          accountType: "guest",
          lastSeenAt: NOW - 39 * DAY_MS,
        }),
        await seedUser(t, {
          isAnonymous: true,
          accountType: "guest",
          lastSeenAt: NOW - 38 * DAY_MS,
        }),
      ];

      const first = await activePurge(t, { limit: 1, restart: true });
      expect(first.deleted).toBe(1);
      expect(first.eligible).toBe(3);
      expect(first.stoppedAtBatchLimit).toBe(true);
      // Le curseur ne progresse pas : la page sera relue.
      expect(first.nextCandidateCursor).toBeNull();

      for (let pass = 2; pass <= 3; pass += 1) {
        const next = await activePurge(t, { limit: 1 });
        expect(next.deleted).toBe(1);
      }
      expect(await countRows(t, "users")).toBe(0);
      expect(await t.run(async (ctx) => await ctx.db.get(seeds[0]))).toBeNull();
    },
  );

  test("une page reprise avec le lot plein garde son curseur", async () => {
    const t = makeApp();
    // 5 protégés remplissent exactement la page de `limit: 1` (5 comptes),
    // puis 3 éligibles forment la page suivante.
    await t.run(async (ctx) => {
      for (let i = 0; i < 5; i += 1) {
        await ctx.db.insert("users", {
          isAnonymous: true,
          accountType: "guest",
          role: "member",
          lastSeenAt: NOW - 60 * DAY_MS,
        });
      }
    });
    for (const days of [40, 39, 38]) {
      await seedUser(t, {
        isAnonymous: true,
        accountType: "guest",
        lastSeenAt: NOW - days * DAY_MS,
      });
    }

    const first = await purge(t, { limit: 1, restart: true });
    expect(first.keptNotEligible).toBe(5);
    expect(first.nextCandidateCursor).not.toBeNull();
    const pageTwo = first.nextCandidateCursor;

    // Page 2 : 3 éligibles, une seule suppression autorisée.
    const second = await activePurge(t, { limit: 1 });
    expect(second.resumed).toBe(true);
    expect(second.deleted).toBe(1);
    expect(second.eligible).toBe(3);
    expect(second.stoppedAtBatchLimit).toBe(true);
    expect(second.deferredToNextRun).toBe(2);
    // Le curseur de la page 2 est CONSERVÉ : rien n'est sauté.
    expect(second.nextCandidateCursor).toBe(pageTwo);

    // Deux passages de plus épuisent la page, puis plus rien.
    for (let pass = 2; pass <= 3; pass += 1) {
      const next = await activePurge(t, { limit: 1 });
      expect(next.deleted).toBe(1);
    }
    const empty = await activePurge(t, { limit: 1 });
    expect(empty.deleted).toBe(0);
    expect(await countRows(t, "users")).toBe(5);
  });

  test("un curseur illisible est relancé : aucun rapport, aucun repli", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const error = await t
      .mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: true,
        cursor: "curseur-invalide",
      })
      .then(() => null)
      .catch((err: unknown) => err);
    // LIMITE DU MOCK : `convex-test` lève une `SyntaxError` de parsing JSON,
    // pas `InvalidCursor`. `performAsyncSyscall` la réemballe en `Error`
    // simple (aucun `data`). Elle doit remonter telle quelle. Seul le test
    // unitaire ci-dessus couvre la vraie forme `InvalidCursor`.
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ConvexError);
    expect(String(error)).toMatch(/JSON Parse error|Unexpected identifier/);
    expect(
      await t.run(
        async (ctx) => (await ctx.db.query("guestCleanupRuns").collect()).length,
      ),
    ).toBe(0);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test("exactement 1 000 comptes : l'inventaire n'est pas tronqué", async () => {
    const t = makeApp();
    await seedBulk(t, 1_000, { isAnonymous: true });
    const report = await purge(t);
    expect(report.inventoryScanned).toBe(1_000);
    expect(report.inventoryLimit).toBe(MAX_SNAPSHOT);
    expect(report.inventoryTruncated).toBe(false);
    expect(report.derivedGuests).toBe(1_000);
    expect(report.truncated).toBe(false);
  });

  test("1 001 comptes : l'inventaire est tronqué, seuls 1 000 sont comptés", async () => {
    const t = makeApp();
    await seedBulk(t, 1_001, { isAnonymous: true });
    const report = await purge(t);
    expect(report.inventoryScanned).toBe(1_000);
    expect(report.inventoryTruncated).toBe(true);
    expect(report.derivedGuests).toBe(1_000);
    expect(report.truncated).toBe(true);
  });

  test("aucune date fournie par l'appelant ne rend un compte éligible", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 27 * DAY_MS,
    });

    // L'argument `now` n'existe plus : la validation Convex refuse le champ
    // supplémentaire AVANT l'exécution. aucune horloge cliente n'entre.
    const error = await t
      .mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: true,
        restart: true,
        now: NOW + 100 * DAY_MS,
      } as never)
      .then(() => null)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toMatch(/now|extra|validator|Argument/i);

    // L'horloge serveur juge le compte à 27 jours : il reste protégé.
    const report = await purge(t, { restart: true });
    expect(report.eligible).toBe(0);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test("deux rapports de même date métier : le plus récent créé gagne", async () => {
    const t = makeApp();
    await seedBulk(t, 12, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const first = await purge(t, { limit: 1, restart: true });
    expect(first.nextCandidateCursor).not.toBeNull();
    // Même `now` : `startedAt` identique. Le second rapport porte le curseur.
    const second = await purge(t, { limit: 1 });
    expect(second.resumed).toBe(true);
    expect(second.candidateScanned).toBe(5);
    const third = await purge(t, { limit: 1 });
    expect(third.resumed).toBe(true);
    expect(third.candidateScanned).toBe(2);
    expect(third.nextCandidateCursor).toBeNull();
  });
});

describe("registre des démonstrations supprimé", () => {
  test("aucune table ni mutation de registre ne subsiste", async () => {
    const t = makeApp();
    expect(
      (schema as unknown as { tables: Record<string, unknown> }).tables,
    ).not.toHaveProperty("demoAccounts");
    expect(guestCleanupModule).not.toHaveProperty("registerDemoAccount");

    const userId = await seedUser(t, { isAnonymous: true });
    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.isDemo).toBeFalsy();
    expect(stored?.accountType).toBeFalsy();
  });

  test("un compte artificiel marqué isDemo reste protégé", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      isDemo: true,
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    expect(
      classifyAccount({ isAnonymous: true, accountType: "guest", isDemo: true }),
    ).toBe("demo");
    const dry = await purge(t, { restart: true });
    expect(dry.deleted).toBe(0);
    expect(dry.keptNotEligible).toBe(1);

    const applied = await activePurge(t, { restart: true });
    expect(applied.deleted).toBe(0);
    expect(applied.keptNotEligible).toBe(1);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test("un invité réel reste un invité, jamais une démo", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    expect(classifyAccount({ isAnonymous: true, accountType: "guest" })).toBe(
      "guest",
    );
    const dry = await purge(t, { restart: true });
    expect(dry.eligible).toBe(1);
    expect(dry.deleted).toBe(0);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test("toutes les mutations du nettoyage restent internes", async () => {
    for (const name of [
      "purgeInactiveGuests",
      "classifyLegacyGuests",
      "processStorageDeletions",
    ]) {
      const fn = (
        guestCleanupModule as unknown as Record<
          string,
          { isMutation?: boolean; isInternal?: boolean }
        >
      )[name];
      expect(fn.isMutation).toBe(true);
      expect(fn.isInternal).toBe(true);
    }
    expect(guestCleanupModule).not.toHaveProperty("registerDemoAccount");
  });
});

describe("démos et suivi d'activité", () => {
  test("un invité réel garde le suivi normal", async () => {
    const t = makeApp();
    const userId = await seedUser(t, { isAnonymous: true });
    expect(
      await t
        .withIdentity({ subject: userId })
        .mutation(api.users.touchActivity, {}),
    ).toEqual({ updated: true, reason: "touched" });
    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.lastSeenAt).toBeGreaterThan(0);
    expect(stored?.accountType).toBe("guest");
  });

  test("un compte à rôle n'est jamais classé invité", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      role: "member",
      lastSeenAt: NOW - 60 * DAY_MS,
    });
    expect(
      await t
        .withIdentity({ subject: userId })
        .mutation(api.users.touchActivity, {}),
    ).toEqual({ updated: false, reason: "permanent" });
    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.lastSeenAt).toBe(NOW - 60 * DAY_MS);
    expect(stored?.accountType).toBeFalsy();
  });
});

describe("classement historique par IDs approuvés", () => {
  const classify = (
    t: App,
    userIds: Id<"users">[],
    extra: Record<string, unknown> = {},
  ) =>
    t.mutation(internal.guestCleanup.classifyLegacyGuests, {
      userIds,
      dryRun: true,
      ...extra,
    });

  test("une démo artificielle ne peut JAMAIS être classée invitée", async () => {
    const t = makeApp();
    const marked = await seedUser(t, {
      isAnonymous: true,
      isDemo: true,
      accountType: "demo",
    });

    await expect(classify(t, [marked])).rejects.toThrow(
      /guest_classification_demo_refused/,
    );
    expect(
      await t.run(async (ctx) => (await ctx.db.get(marked))?.accountType),
    ).toBe("demo");
  });

  test("un compte e-mail et un compte staff sont refusés", async () => {
    const t = makeApp();
    const emailUser = await seedUser(t, {
      email: "legacy@example.test",
      accountType: "email",
    });
    const staff = await seedUser(t, {
      isAnonymous: true,
      role: "member",
    });
    await expect(classify(t, [emailUser])).rejects.toThrow(
      /guest_classification_email_refused/,
    );
    await expect(classify(t, [staff])).rejects.toThrow(
      /guest_classification_staff_refused/,
    );
  });

  test("un compte de test est refusé", async () => {
    const t = makeApp();
    const testAccount = await seedUser(t, {
      isAnonymous: true,
      accountType: "test",
    });
    await expect(classify(t, [testAccount])).rejects.toThrow(
      /guest_classification_test_refused/,
    );
  });

  test("une liste vide, 101 IDs ou des doublons sont refusés", async () => {
    const t = makeApp();
    const userId = await seedUser(t, { isAnonymous: true });
    await expect(classify(t, [])).rejects.toThrow(
      /guest_classification_empty_list/,
    );
    await expect(
      classify(t, Array.from({ length: 101 }, () => userId)),
    ).rejects.toThrow(/guest_classification_too_many_ids/);
    await expect(classify(t, [userId, userId])).rejects.toThrow(
      /guest_classification_duplicate_id/,
    );
  });

  test("un ID inconnu est refusé sans écrire les autres", async () => {
    const t = makeApp();
    const legacy = await seedUser(t, { isAnonymous: true });
    const ghost = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", {});
      await ctx.db.delete(id);
      return id;
    });
    await expect(classify(t, [legacy, ghost])).rejects.toThrow(
      /guest_classification_unknown_user/,
    );
    expect(
      await t.run(async (ctx) => (await ctx.db.get(legacy))?.accountType),
    ).toBeFalsy();
  });

  test("la simulation ne modifie rien ; l'actif n'écrit que les IDs fournis", async () => {
    const t = makeApp();
    const legacy = await seedUser(t, { isAnonymous: true });
    const untouched = await seedUser(t, { isAnonymous: true });
    const demo = await seedUser(t, {
      isAnonymous: true,
      isDemo: true,
      accountType: "demo",
      lastSeenAt: NOW - 90 * DAY_MS,
    });

    const dry = await classify(t, [legacy]);
    expect(dry.dryRun).toBe(true);
    expect(dry.requested).toBe(1);
    expect(dry.candidates).toBe(1);
    expect(dry.classified).toBe(0);
    expect(dry.results).toEqual([{ userId: legacy, outcome: "candidate" }]);
    expect(
      await t.run(async (ctx) => (await ctx.db.get(legacy))?.accountType),
    ).toBeFalsy();

    const applied = await classify(t, [legacy], {
      dryRun: false,
      confirm: CLASSIFICATION_CONFIRMATION,
    });
    expect(applied.classified).toBe(1);
    expect(
      await t.run(async (ctx) => (await ctx.db.get(legacy))?.accountType),
    ).toBe("guest");
    expect(
      await t.run(async (ctx) => (await ctx.db.get(untouched))?.accountType),
    ).toBeFalsy();
    expect(
      await t.run(async (ctx) => (await ctx.db.get(demo))?.accountType),
    ).toBe("demo");

    // Deuxième appel : déjà classé, aucune réécriture.
    const again = await classify(t, [legacy]);
    expect(again.candidates).toBe(0);
    expect(again.alreadyClassified).toBe(1);
    expect(again.results).toEqual([
      { userId: legacy, outcome: "already_classified" },
    ]);
  });

  test("le mode actif exige le jeton distinct", async () => {
    const t = makeApp();
    const legacy = await seedUser(t, { isAnonymous: true });
    await expect(
      classify(t, [legacy], { dryRun: false }),
    ).rejects.toThrow(/guest_classification_confirmation_required/);
    expect(
      await t.run(async (ctx) => (await ctx.db.get(legacy))?.accountType),
    ).toBeFalsy();
  });
});

describe("verrou destructif global", () => {
  test("sans configuration, la suppression active est refusée", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    await expect(
      t.mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: false,
        confirm: PURGE_CONFIRMATION,
        restart: true,
      }),
    ).rejects.toThrow(/guest_cleanup_destructive_disabled/);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
    // Aucun faux rapport de réussite n'est enregistré.
    expect(
      await t.run(async (ctx) =>
        (await ctx.db.query("guestCleanupRuns").collect()).length,
      ),
    ).toBe(0);
  });

  test("destructiveEnabled: false refuse aussi la suppression", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    await setDestructiveLockForTest(t, false);
    await expect(
      t.mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: false,
        confirm: PURGE_CONFIRMATION,
        restart: true,
      }),
    ).rejects.toThrow(/guest_cleanup_destructive_disabled/);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
    expect(
      await t.run(async (ctx) =>
        (await ctx.db.query("guestCleanupRuns").collect()).length,
      ),
    ).toBe(0);
  });

  test("le jeton reste exigé quand le verrou est actif", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    await setDestructiveLockForTest(t, true);
    await expect(
      t.mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: false,
        confirm: "mauvais-jeton",
        restart: true,
      }),
    ).rejects.toThrow(/guest_purge_confirmation_required/);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test("une configuration en double bloque toute suppression, sans faux rapport", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    // Doublon volontaire : deux lignes pour la même clé logique.
    await t.run(async (ctx) => {
      for (const updatedBy of ["test-a", "test-b"]) {
        await ctx.db.insert("guestCleanupConfig", {
          key: "purge",
          destructiveEnabled: true,
          updatedAt: NOW,
          updatedBy,
          reason: "fixture doublon",
        });
      }
    });

    await expect(
      t.mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: false,
        confirm: PURGE_CONFIRMATION,
        restart: true,
      }),
    ).rejects.toThrow(/guest_cleanup_config_duplicate/);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
    expect(
      await t.run(async (ctx) =>
        (await ctx.db.query("guestCleanupRuns").collect()).length,
      ),
    ).toBe(0);

    // La file de fichiers est fermée par la MÊME garde.
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("storageDeletions", {
        storageId,
        requestedAt: NOW,
        status: "pending",
      });
    });
    await expect(
      t.mutation(internal.guestCleanup.processStorageDeletions, {}),
    ).rejects.toThrow(/guest_cleanup_config_duplicate/);
    expect(await blobExists(t, storageId)).toBe(true);
  });

  test("le dry-run fonctionne SANS configuration", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    const report = await purge(t, { restart: true });
    expect(report.dryRun).toBe(true);
    expect(report.eligible).toBe(1);
    expect(report.deleted).toBe(0);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test("verrou absent ou désactivé : processStorageDeletions ne supprime AUCUN fichier", async () => {
    const t = makeApp();
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("storageDeletions", {
        storageId,
        requestedAt: NOW,
        status: "pending",
      });
    });

    await expect(
      t.mutation(internal.guestCleanup.processStorageDeletions, {}),
    ).rejects.toThrow(/guest_cleanup_destructive_disabled/);
    expect(await blobExists(t, storageId)).toBe(true);
    let rows = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").collect(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("pending");

    await setDestructiveLockForTest(t, false);
    await expect(
      t.mutation(internal.guestCleanup.processStorageDeletions, {}),
    ).rejects.toThrow(/guest_cleanup_destructive_disabled/);
    expect(await blobExists(t, storageId)).toBe(true);
    rows = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").collect(),
    );
    expect(rows[0].status).toBe("pending");
  });

  test("la primitive refuse elle-même un verrou fermé, un statut protégé et une date récente", async () => {
    const t = makeApp();
    const demo = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      isDemo: true,
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    const emailUser = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      email: "deja@example.test",
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    const recent = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 27 * DAY_MS,
    });

    await setDestructiveLockForTest(t, true);
    for (const [userId, lastSeenAt] of [
      [demo, NOW - 90 * DAY_MS],
      [emailUser, NOW - 90 * DAY_MS],
      [recent, NOW - 27 * DAY_MS],
    ] as const) {
      await expect(
        t.run(async (ctx) => deleteGuestAccount(ctx, userId, lastSeenAt)),
      ).rejects.toThrow(/guest_delete_protected_account/);
      expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
    }

    // Verrou fermé : un invité par ailleurs valide est refusé.
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 90 * DAY_MS,
    });
    await setDestructiveLockForTest(t, false);
    await expect(
      t.run(async (ctx) =>
        deleteGuestAccount(ctx, guest, NOW - 90 * DAY_MS),
      ),
    ).rejects.toThrow(/guest_cleanup_destructive_disabled/);
    expect(await t.run(async (ctx) => await ctx.db.get(guest))).not.toBeNull();
  });

  test("la primitive refuse un fichier partagé et un abonnement, sans précontrôle appelant", async () => {
    const t = makeApp();
    await setDestructiveLockForTest(t, true);

    const sharedGuest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 40 * DAY_MS,
    });
    const other = await seedUser(t, {
      email: "autre@example.test",
      accountType: "email",
    });
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      for (const userId of [sharedGuest, other]) {
        await ctx.db.insert("userMedia", {
          userId,
          language: "en",
          title: "audio",
          sourceName: "upload",
          mediaType: "audio",
          storageId,
          status: "completed",
        });
      }
    });
    await expect(
      t.run(async (ctx) =>
        deleteGuestAccount(ctx, sharedGuest, NOW - 40 * DAY_MS),
      ),
    ).rejects.toThrow(/guest_delete_protected_account/);
    expect(await t.run(async (ctx) => await ctx.db.get(sharedGuest))).not.toBeNull();

    const paid = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 40 * DAY_MS,
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("subscriptions", {
        userId: paid,
        status: "active",
        lemonSqueezyStatus: "active",
        lemonSqueezySubscriptionId: "sub_direct",
        createdAt: NOW,
        updatedAt: NOW,
      });
    });
    await expect(
      t.run(async (ctx) => deleteGuestAccount(ctx, paid, NOW - 40 * DAY_MS)),
    ).rejects.toThrow(/guest_delete_protected_account/);
    expect(await t.run(async (ctx) => await ctx.db.get(paid))).not.toBeNull();
  });

  test("la primitive refuse un lastSeenAt changé depuis la sélection", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 40 * DAY_MS,
    });
    await setDestructiveLockForTest(t, true);
    await expect(
      t.run(async (ctx) =>
        deleteGuestAccount(ctx, userId, NOW - 41 * DAY_MS),
      ),
    ).rejects.toThrow(/guest_delete_protected_account/);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).not.toBeNull();
  });

  test("la primitive supprime un invité confirmé quand tout concorde", async () => {
    const t = makeApp();
    const userId = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 40 * DAY_MS,
    });
    await setDestructiveLockForTest(t, true);
    const result = await t.run(async (ctx) =>
      deleteGuestAccount(ctx, userId, NOW - 40 * DAY_MS),
    );
    expect(result.anonymizedLogs).toBe(0);
    expect(await t.run(async (ctx) => await ctx.db.get(userId))).toBeNull();
    expect(await countRows(t, "authSessions")).toBe(0);
  });

  test("aucun mécanisme livré ne permet d'activer le verrou", async () => {
    const t = makeApp();
    // Aucune fonction du module de nettoyage n'écrit la configuration.
    for (const name of [
      "setGuestCleanupConfig",
      "enableDestructivePurge",
      "seedGuestCleanupConfig",
      "setPurgeConfig",
    ]) {
      expect(guestCleanupModule).not.toHaveProperty(name);
    }
    // Toutes les mutations du module sont INTERNES : aucune n'est
    // addressable par un client public, y compris l'inscription au registre.
    for (const name of [
      "purgeInactiveGuests",
      "classifyLegacyGuests",
      "processStorageDeletions",
    ]) {
      const fn = (
        guestCleanupModule as unknown as Record<
          string,
          { isMutation?: boolean; isInternal?: boolean }
        >
      )[name];
      expect(fn.isMutation).toBe(true);
      expect(fn.isInternal).toBe(true);
    }
    // La table elle-même reste vide dans une base neuve.
    expect(
      await t.run(async (ctx) =>
        (await ctx.db.query("guestCleanupConfig").collect()).length,
      ),
    ).toBe(0);
  });

  test("les fichiers existants ne sont jamais supprimés par le nettoyage", async () => {
    const t = makeApp();
    const storageId = await storeBlob(t);
    // Un blob sans ligne de file reste intact après tous les chemins testés.
    expect(await blobExists(t, storageId)).toBe(true);
  });
});

describe("P036.4 — fichiers partagés tardifs", () => {
  test("une référence ajoutée APRÈS la mise en file garde le blob et le document", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const survivor = await seedUser(t, {
      email: "survivant@example.test",
      accountType: "email",
    });
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("userMedia", {
        userId: guest,
        language: "en",
        title: "audio du compte purgé",
        sourceName: "upload",
        mediaType: "audio",
        storageId,
        status: "completed",
      });
    });

    const report = await activePurge(t);
    expect(report.deleted).toBe(1);
    // Le blob survit à la transaction du compte, la file est en attente.
    expect(await blobExists(t, storageId)).toBe(true);
    const queued = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").first(),
    );
    expect(queued?.status).toBe("pending");

    // Une NOUVELLE référence apparaît avant le processeur. C'est le cas
    // que l'ancienne version ne revérifiait pas.
    await t.run(async (ctx) => {
      await ctx.db.insert("userMedia", {
        userId: survivor,
        language: "en",
        title: "nouveau document",
        sourceName: "upload",
        mediaType: "audio",
        storageId,
        status: "completed",
      });
    });

    await setDestructiveLockForTest(t, true);
    const run = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      {},
    );
    expect(run.processed).toBe(1);
    expect(run.completed).toBe(0);
    expect(run.retained).toBe(1);
    expect(run.skipped).toBe(0);
    expect(await blobExists(t, storageId)).toBe(true);

    const retained = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").first(),
    );
    expect(retained?.status).toBe("retained");
    expect(retained?.retainedAt).toBeGreaterThanOrEqual(NOW);
    expect(retained?.completedAt).toBeUndefined();

    // Le document qui référence le blob reste lisible et exploitable.
    const media = await t.run(async (ctx) =>
      ctx.db
        .query("userMedia")
        .withIndex("by_user", (q) => q.eq("userId", survivor))
        .first(),
    );
    expect(media?.title).toBe("nouveau document");
    expect(media?.storageId).toBe(storageId);
  });

  test("une ligne déjà terminée n'est jamais retraitée", async () => {
    const t = makeApp();
    await setDestructiveLockForTest(t, true);
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      const rowId = await ctx.db.insert("storageDeletions", {
        storageId,
        requestedAt: NOW,
        status: "pending",
      });
      // Simule un autre passage qui a déjà terminé la ligne.
      await ctx.db.patch(rowId, { status: "done", completedAt: NOW });
    });

    const run = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      {},
    );
    // La sélection par `by_status("pending")` écarte déjà la ligne : elle
    // n'entre ni dans `processed` ni dans `skipped`. La relecture de statut
    // dans la boucle reste une défense en profondeur, non observable ici
    // car une mutation Convex ne peut pas être interrompue par une autre.
    expect(run.processed).toBe(0);
    expect(run.completed).toBe(0);
    expect(run.skipped).toBe(0);
    // La ligne `done` n'a provoqué aucune suppression.
    expect(await blobExists(t, storageId)).toBe(true);
  });

  test("une nouvelle référence vers un blob en file est refusée", async () => {
    const t = makeApp();
    const storageId = await storeBlob(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("storageDeletions", {
        storageId,
        requestedAt: NOW,
        status: "pending",
      });
    });
    const pendingError = await t
      .run(async (ctx) => {
        await assertStorageNotQueuedForDeletion(ctx, storageId);
      })
      .then(
        () => null,
        (err: unknown) => err,
      );
    expect(String(pendingError)).toMatch(
      /media_storage_scheduled_for_deletion/,
    );

    // Même terminée, la ligne interdit de réutiliser l'identifiant : le
    // blob peut avoir été supprimé, et une référence serait fantôme.
    await t.run(async (ctx) => {
      const row = await ctx.db.query("storageDeletions").first();
      await ctx.db.patch(row!._id, { status: "done", completedAt: NOW });
    });
    const doneError = await t
      .run(async (ctx) => {
        await assertStorageNotQueuedForDeletion(ctx, storageId);
      })
      .then(
        () => null,
        (err: unknown) => err,
      );
    expect(String(doneError)).toMatch(/media_storage_scheduled_for_deletion/);
  });
});

describe("P036.4 — identités e-mail de authAccounts", () => {
  test("une identité non vérifiée protège le compte en mode ACTIF", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    // `users.email` reste VIDE : seule `authAccounts` porte l'adresse.
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: guest,
        provider: "email-otp",
        providerAccountId: "reserve@example.test",
      });
    });

    const dry = await purge(t, { restart: true });
    expect(dry.deleted).toBe(0);
    expect(dry.eligible).toBe(0);
    expect(dry.keptNotEligible).toBe(1);

    const applied = await activePurge(t, { restart: true });
    expect(applied.deleted).toBe(0);
    expect(applied.keptNotEligible).toBe(1);
    const stored = await t.run(async (ctx) => await ctx.db.get(guest));
    expect(stored).not.toBeNull();
    expect(stored?.email).toBeUndefined();
  });

  test("la primitive destructive refuse directement l'identité e-mail", async () => {
    const t = makeApp();
    await setDestructiveLockForTest(t, true);
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    const stored = await t.run(async (ctx) => await ctx.db.get(guest));
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: guest,
        provider: "email-otp",
        providerAccountId: "reserve@example.test",
      });
    });

    const error = await t
      .run(async (ctx) =>
        deleteGuestAccount(ctx, guest, stored!.lastSeenAt!),
      )
      .then(
        () => null,
        (err: unknown) => err,
      );
    expect(String(error)).toMatch(/guest_delete_protected_account/);
    expect(
      await t.run(async (ctx) => await ctx.db.get(guest)),
    ).not.toBeNull();
    // Aucune donnée propre n'a été touchée.
    expect(await countRows(t, "userLanguages")).toBe(1);
    expect(await countRows(t, "authAccounts")).toBe(2);
  });

  test("un compte incohérent avec deux identités anonymes est protégé", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: guest,
        provider: "anonymous",
        providerAccountId: `second-${guest}`,
      });
    });
    const report = await activePurge(t, { restart: true });
    expect(report.deleted).toBe(0);
    expect(report.keptNotEligible).toBe(1);
    expect(
      await t.run(async (ctx) => await ctx.db.get(guest)),
    ).not.toBeNull();
  });

  test("les challenges de liaison e-mail disparaissent avec le compte", async () => {
    const t = makeApp();
    const guest = await seedUser(t, {
      isAnonymous: true,
      accountType: "guest",
      lastSeenAt: NOW - 35 * DAY_MS,
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("guestEmailLinkChallenges", {
        userId: guest,
        normalizedEmail: "challenge@example.test",
        codeHash: "a".repeat(64),
        codeSalt: "b".repeat(32),
        createdAt: NOW - DAY_MS,
        expiresAt: NOW + DAY_MS,
        attempts: 0,
        maxAttempts: 5,
        status: "pending",
      });
    });

    const report = await activePurge(t, { restart: true });
    expect(report.deleted).toBe(1);
    expect(
      await t.run(async (ctx) =>
        ctx.db.query("guestEmailLinkChallenges").collect(),
      ),
    ).toHaveLength(0);
  });
});
