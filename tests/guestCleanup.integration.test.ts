/**
 * PURGE DES INVITÉS — 28 jours d'inactivité, testée sur les vraies fonctions.
 *
 * `convex-test` exécute `guestCleanup.purgeInactiveGuests` dans une base en
 * mémoire, avec le vrai schéma. Aucun déploiement, aucune donnée réelle.
 *
 * Couverture :
 *  - classement A/B/C/D et profils sans date fiable (conservés) ;
 *  - seuil exact : 27 jours conservé, 28 jours éligible, 35 jours supprimé ;
 *  - dry-run sans aucune suppression ;
 *  - mode actif protégé par un jeton de confirmation ;
 *  - suppression en cascade : données, sessions, jetons, comptes d'auth ;
 *  - aucune donnée d'un autre compte touchée, aucun profil fantôme ;
 *  - idempotence d'un second passage ;
 *  - `touchActivity` : invité seulement, écriture limitée, jamais un compte
 *    e-mail ni une session absente.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";

import schema from "../src/convex/schema";
import { api, internal } from "../src/convex/_generated/api";
import { isoWeekKey } from "../src/convex/leaderboard";
import {
  GUEST_INACTIVITY_MS,
  PURGE_CONFIRMATION,
} from "../src/convex/guestCleanup";
import type { Id } from "../src/convex/_generated/dataModel";

const DAY_MS = 86_400_000;
const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "guestCleanup.ts": () => import("../src/convex/guestCleanup"),
  "leaderboard.ts": () => import("../src/convex/leaderboard"),
  "users.ts": () => import("../src/convex/users"),
};

function makeApp() {
  return convexTest(schema, modules);
}

type App = ReturnType<typeof makeApp>;

type Seed = {
  isAnonymous?: boolean;
  email?: string;
  role?: "admin" | "user" | "member";
  displayName?: string;
  lastSeenAt?: number;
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

async function countRows(t: App, table: "users" | "userLanguages" | "authSessions" | "authAccounts" | "authRefreshTokens" | "weeklyXp") {
  return await t.run(async (ctx) => (await ctx.db.query(table).collect()).length);
}

async function seedMatrix(t: App) {
  const guest27 = await seedUser(t, {
    isAnonymous: true,
    displayName: "Invité 27",
    lastSeenAt: NOW - 27 * DAY_MS,
  });
  const guest28 = await seedUser(t, {
    isAnonymous: true,
    displayName: "Invité 28",
    lastSeenAt: NOW - 28 * DAY_MS,
  });
  const guest35 = await seedUser(t, {
    isAnonymous: true,
    displayName: "Invité 35",
    lastSeenAt: NOW - 35 * DAY_MS,
  });
  const guestActive = await seedUser(t, {
    isAnonymous: true,
    displayName: "Invité actif",
    lastSeenAt: NOW - 5 * DAY_MS,
  });
  const guestReactivated = await seedUser(t, {
    isAnonymous: true,
    displayName: "Invité revenu",
    lastSeenAt: NOW - DAY_MS,
  });
  const guestNoDate = await seedUser(t, {
    isAnonymous: true,
    displayName: "Invité sans date",
  });
  const emailUser = await seedUser(t, {
    email: "membre@example.test",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const converted = await seedUser(t, {
    isAnonymous: false,
    email: "converti@example.test",
    lastSeenAt: NOW - 60 * DAY_MS,
  });
  const demo = await seedUser(t, {
    isAnonymous: true,
    role: "member",
    displayName: "Démo",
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
    emailUser,
    converted,
    demo,
    indeterminate,
  };
}

describe("inventaire et dry-run", () => {
  test("le dry-run classe les profils et ne supprime RIEN", async () => {
    const t = makeApp();
    const seeds = await seedMatrix(t);
    const usersBefore = await countRows(t, "users");

    const report = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: true,
      now: NOW,
    });

    expect(report.dryRun).toBe(true);
    expect(report.retentionDays).toBe(28);
    expect(report.cutoff).toBe(NOW - GUEST_INACTIVITY_MS);
    expect(report.scanned).toBe(10);
    expect(report.guestsConfirmed).toBe(6); // la démo à rôle est comptée À PART
    expect(report.roleAccounts).toBe(1);
    expect(report.emailAccounts).toBe(2); // e-mail + invité converti
    expect(report.indeterminate).toBe(1);
    expect(report.guestsWithoutActivityDate).toBe(1);
    expect(report.eligible).toBe(2); // 28 j et 35 j
    expect(report.deleted).toBe(0);
    // La démo (60 j) est candidate par la date mais REFUSÉE par la nature.
    expect(report.keptNotEligible).toBe(1);
    expect(report.candidates).toBe(3);

    expect(await countRows(t, "users")).toBe(usersBefore);
    expect(await countRows(t, "userLanguages")).toBe(10);
    expect(seeds.guest28).toBeTruthy();
  });

  test("le journal d'exécution ne contient aucune donnée personnelle", async () => {
    const t = makeApp();
    await seedMatrix(t);
    await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: true,
      now: NOW,
    });
    const runs = await t.run(async (ctx) => ctx.db.query("guestCleanupRuns").collect());
    expect(runs).toHaveLength(1);
    expect(runs[0].eligible).toBe(2);
    expect(runs[0].deleted).toBe(0);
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
    expect(await countRows(t, "users")).toBe(10);
  });

  test("supprime les invités éligibles et leurs données, garde les autres", async () => {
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
      seeds.emailUser,
      seeds.converted,
      seeds.demo,
      seeds.indeterminate,
    ]) {
      expect(remaining, String(kept)).toContain(kept);
    }

    // Cascade : 2 profils × (langue, stats, XP, custom, session, compte, jeton, code).
    expect(await countRows(t, "userLanguages")).toBe(8);
    expect(await countRows(t, "weeklyXp")).toBe(8);
    expect(await countRows(t, "authSessions")).toBe(8);
    expect(await countRows(t, "authAccounts")).toBe(8);
    expect(await countRows(t, "authRefreshTokens")).toBe(8);
    expect(
      await t.run(async (ctx) => (await ctx.db.query("authVerificationCodes").collect()).length),
    ).toBe(8);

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
    const first = await t.mutation(internal.guestCleanup.purgeInactiveGuests, args);
    const second = await t.mutation(internal.guestCleanup.purgeInactiveGuests, args);
    expect(first.deleted).toBe(2);
    expect(second.deleted).toBe(0);
    expect(second.eligible).toBe(0);
    expect(await countRows(t, "users")).toBe(8);
  });

  test("le profil supprimé disparaît du classement", async () => {
    const t = makeApp();
    const seeds = await seedMatrix(t);

    const before = await t.query(api.leaderboard.getCurrentLeaderboard, {});
    expect(before.entries.some((row) => row.userId === seeds.guest35)).toBe(true);

    await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
    });

    const after = await t.query(api.leaderboard.getCurrentLeaderboard, {});
    expect(after.entries.some((row) => row.userId === seeds.guest35)).toBe(false);
    expect(after.entries.some((row) => row.userId === seeds.guest27)).toBe(true);
  });

  test("le lot est borné et la suite est traitée au passage suivant", async () => {
    const t = makeApp();
    await seedMatrix(t);
    // Le tri est par date croissante : la démo (60 j) passe avant les invités
    // de 35 j et 28 j. Elle consomme un emplacement de lot mais n'est JAMAIS
    // supprimée — la borne protège la transaction, pas la nature du compte.
    const first = await t.mutation(internal.guestCleanup.purgeInactiveGuests, {
      dryRun: false,
      confirm: PURGE_CONFIRMATION,
      now: NOW,
      limit: 1,
    });
    expect(first.candidates).toBe(3); // la fenêtre de lecture absorbe la démo
    expect(first.deleted).toBe(1);
    expect(first.keptNotEligible).toBe(1);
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
    expect(third.keptNotEligible).toBe(1);
  });
});

describe("touchActivity", () => {
  test("un invité écrit sa date d'activité, puis est limité à une écriture par heure", async () => {
    const t = makeApp();
    // Horloge réelle : `touchActivity` lit `Date.now()`, jamais une valeur
    // fournie par le client.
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

    expect(await asGuest.mutation(api.users.touchActivity, {})).toEqual({
      updated: false,
      reason: "throttled",
    });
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

  test("un compte e-mail n'est jamais touché et une session absente non plus", async () => {
    const t = makeApp();
    const userId = await seedUser(t, { email: "membre@example.test" });
    const asUser = t.withIdentity({ subject: userId });
    expect(await asUser.mutation(api.users.touchActivity, {})).toEqual({
      updated: false,
      reason: "permanent",
    });
    expect(
      await t.run(async (ctx) => (await ctx.db.get(userId))?.lastSeenAt),
    ).toBeFalsy();

    expect(await t.mutation(api.users.touchActivity, {})).toEqual({
      updated: false,
      reason: "signed_out",
    });
  });
});
