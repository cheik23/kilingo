/**
 * PURGE DES INVITÉS — 28 jours d'inactivité, testée sur les vraies fonctions.
 *
 * `convex-test` exécute `guestCleanup.purgeInactiveGuests` dans une base en
 * mémoire, avec le vrai schéma. Aucun déploiement, aucune donnée réelle.
 *
 * Couverture :
 *  - classification persistée : invité confirmé, démo, e-mail, staff, test,
 *    type absent (protégé), statut contradictoire (protégé) ;
 *  - matrice : actif, 27 j, 28 j exactement, 35 j, réactivé, sans date ;
 *  - dry-run sans aucune suppression ;
 *  - mode actif protégé par un jeton de confirmation ;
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

import schema from "../src/convex/schema";
import { api, internal } from "../src/convex/_generated/api";
import { isoWeekKey } from "../src/convex/leaderboard";
import {
  CLASSIFICATION_CONFIRMATION,
  GUEST_INACTIVITY_MS,
  PURGE_CONFIRMATION,
} from "../src/convex/guestCleanup";
import {
  classifyAccount,
  guestPurgeBlockReason,
} from "../src/convex/accountClassification";
import type { Id } from "../src/convex/_generated/dataModel";

const DAY_MS = 86_400_000;
const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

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
    now: NOW,
    ...extra,
  });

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
    ).toBe("account_type:demo");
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
});

describe("inventaire et dry-run", () => {
  test("le dry-run classe les profils et ne supprime RIEN", async () => {
    const t = makeApp();
    await seedMatrix(t);
    const usersBefore = await countRows(t, "users");

    const report = await purge(t);

    expect(report.dryRun).toBe(true);
    expect(report.retentionDays).toBe(28);
    expect(report.cutoff).toBe(NOW - GUEST_INACTIVITY_MS);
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

  test("le journal d'exécution ne contient aucune donnée personnelle", async () => {
    const t = makeApp();
    await seedMatrix(t);
    await purge(t);
    const runs = await t.run(async (ctx) =>
      ctx.db.query("guestCleanupRuns").collect(),
    );
    expect(runs).toHaveLength(1);
    expect(runs[0].eligible).toBe(2);
    expect(runs[0].deleted).toBe(0);
    expect(runs[0].guestsConfirmed).toBe(7);
    expect(runs[0].demoAccounts).toBe(1);
    expect(runs[0].testAccounts).toBe(1);
    const serialized = JSON.stringify(runs[0]);
    expect(serialized).not.toContain("@");
    expect(serialized).not.toContain("Invité");
  });
});

describe("mode actif", () => {
  test("refuse de supprimer sans jeton de confirmation", async () => {
    const t = makeApp();
    await seedMatrix(t);
    const error = await t
      .mutation(internal.guestCleanup.purgeInactiveGuests, {
        dryRun: false,
        now: NOW,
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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });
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
    const args = {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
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

    await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });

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
    const first = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
      limit: 1,
    });
    expect(first.candidates).toBe(2);
    expect(first.deleted).toBe(1);
    expect(first.keptNotEligible).toBe(0);
    expect(first.truncated).toBe(true); // arrêt au lot effectif

    const second = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
      limit: 1,
    });
    expect(second.deleted).toBe(1);

    const third = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
      limit: 1,
    });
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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
      limit: 1,
    });
    expect(report.candidates).toBe(1);
    expect(report.deleted).toBe(1);
    expect(
      await t.run(async (ctx) => await ctx.db.get(eligible)),
    ).toBeNull();
  });

  test("le classement des invités historiques est en dry-run et protégé par un jeton", async () => {
    const t = makeApp();
    const legacy = await seedUser(t, {
      isAnonymous: true,
      lastSeenAt: NOW - 60 * DAY_MS,
    });
    const demo = await seedUser(t, {
      isAnonymous: true,
      isDemo: true,
      lastSeenAt: NOW - 60 * DAY_MS,
    });
    const emailUser = await seedUser(t, {
      email: "ancien@example.test",
      lastSeenAt: NOW - 60 * DAY_MS,
    });
    const staff = await seedUser(t, {
      isAnonymous: true,
      role: "member",
      lastSeenAt: NOW - 60 * DAY_MS,
    });

    const dry = await t.mutation(
      internal.guestCleanup.classifyLegacyGuests,
      { dryRun: true },
    );
    expect(dry.scanned).toBe(4);
    expect(dry.candidates).toBe(1);
    expect(dry.classified).toBe(0);
    expect(dry.demoExcluded).toBe(1);
    expect(dry.emailExcluded).toBe(1);
    expect(dry.roleExcluded).toBe(1);
    // `t.run` sérialise `undefined` en `null` : on teste l'absence de type.
    expect(
      await t.run(async (ctx) => (await ctx.db.get(legacy))?.accountType),
    ).toBeFalsy();

    const error = await t
      .mutation(internal.guestCleanup.classifyLegacyGuests, { dryRun: false })
      .then(() => null)
      .catch((err: unknown) => err);
    expect(String(error)).toMatch(/guest_classification_confirmation_required/);

    const applied = await t.mutation(
      internal.guestCleanup.classifyLegacyGuests,
      { dryRun: false, confirm: CLASSIFICATION_CONFIRMATION },
    );
    expect(applied.classified).toBe(1);
    expect(
      await t.run(async (ctx) => (await ctx.db.get(legacy))?.accountType),
    ).toBe("guest");
    expect(
      await t.run(async (ctx) => (await ctx.db.get(demo))?.accountType),
    ).toBeFalsy();
    expect(
      await t.run(async (ctx) => (await ctx.db.get(emailUser))?.accountType),
    ).toBeFalsy();
    expect(
      await t.run(async (ctx) => (await ctx.db.get(staff))?.accountType),
    ).toBeFalsy();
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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: Date.now(),
    });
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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });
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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });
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
      { now: NOW },
    );
    expect(run.processed).toBe(1);
    expect(run.completed).toBe(1);
    expect(await blobExists(t, storageId)).toBe(false);
    const done = await t.run(async (ctx) =>
      ctx.db.query("storageDeletions").collect(),
    );
    expect(done[0].status).toBe("done");
    expect(done[0].completedAt).toBe(NOW);

    const again = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      { now: NOW + 1 },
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
    await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });

    // Le blob disparaît par un autre canal AVANT le traitement de la file.
    await t.run(async (ctx) => ctx.storage.delete(storageId));

    const run = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      { now: NOW },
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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });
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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });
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

    await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });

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

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });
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
    ).toEqual({ updated: false, reason: "permanent" });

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
});
