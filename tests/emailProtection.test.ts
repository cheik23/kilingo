/**
 * P037/P037.1 — DÉCISION DU CALLBACK E-MAIL : même `userId`.
 *
 * `decideEmailIdentity` reçoit explicitement `currentUserId` : c'est la
 * décision branchée dans `convexAuth.callbacks.createOrUpdateUser`. Les
 * tests l'exécutent sur une base `convex-test` en mémoire avec les vraies
 * tables du schéma. Aucun déploiement, aucune donnée réelle.
 *
 * Depuis P037.2, le parcours INVITÉ n'appelle `signIn` qu'APRÈS le
 * challenge (`guestLinkCode`) ; le flux réel est exercé dans
 * `guestEmailLink.test.ts`. Le flux `/auth` classique est exercé dans
 * `emailLogin.test.ts`. Ce fichier couvre la décision du callback et ses
 * refus, y compris les branches historiques `type: email/verification`
 * qui ne sont plus atteignables par un fournisseur configuré.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import type { MutationCtx } from "../src/convex/_generated/server";
import type { Id } from "../src/convex/_generated/dataModel";

import schema from "../src/convex/schema";
import {
  decideEmailIdentity,
  resolveAuthUser,
} from "../src/convex/emailIdentity";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "accountClassification.ts": () => import("../src/convex/accountClassification"),
  "emailIdentity.ts": () => import("../src/convex/emailIdentity"),
};

function makeApp() {
  return convexTest(schema, modules);
}
type App = ReturnType<typeof makeApp>;

const EMAIL = "invite@example.test";

async function seedGuest(t: App): Promise<Id<"users">> {
  return await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      isAnonymous: true,
      accountType: "guest",
      displayName: "Baba Street",
      lastSeenAt: Date.now() - 40 * 86_400_000,
      guestProtectionPrompt: {
        firstShownAt: Date.now() - 86_400_000,
        lastShownAt: Date.now() - 86_400_000,
        nextPromptAt: Date.now() + 6 * 86_400_000,
        shownCount: 1,
      },
    });
    await ctx.db.insert("userLanguages", {
      userId,
      language: "en",
      active: true,
      level: "A2",
      xp: 420,
      streak: 3,
    });
    await ctx.db.insert("userStats", {
      userId,
      totalXP: 420,
      level: 2,
      currentStreak: 3,
      longestStreak: 4,
      lastActiveAt: Date.now() - 86_400_000,
      badges: [],
    });
    await ctx.db.insert("userCustomization", {
      userId,
      selectedAvatar: "avatar-1",
      unlocked: ["avatar-1"],
    });
    await ctx.db.insert("weeklyXp", {
      userId,
      weekKey: "2026-W49",
      xp: 120,
      updatedAt: Date.now(),
    });
    const slangId = await ctx.db.insert("slangExpressions", {
      language: "en",
      expression: "woke",
      meaning: "éveillé aux injustices",
      context: "débat",
      register: "casual",
      popularity: 60,
      region: "US",
    });
    await ctx.db.insert("slangFavorites", {
      userId,
      slangId,
      addedAt: Date.now() - 86_400_000,
    });
    await ctx.db.insert("learningSessions", {
      userId,
      language: "en",
      kind: "srs",
      itemsLearned: 12,
      completedAt: Date.now() - 86_400_000,
    });
    await ctx.db.insert("userAchievements", {
      userId,
      achievementId: "first-step",
      progress: 1,
      completed: true,
      completedAt: Date.now() - 86_400_000,
    });
    await ctx.db.insert("authAccounts", {
      userId,
      provider: "anonymous",
      providerAccountId: `anon-${userId}`,
    });
    return userId;
  });
}

function request(ctx: MutationCtx, userId: Id<"users">, email = EMAIL) {
  return decideEmailIdentity(ctx, {
    existingUserId: null,
    type: "email",
    providerId: "email-otp",
    profile: { email },
    currentUserId: userId,
  });
}

function verify(
  ctx: MutationCtx,
  userId: Id<"users">,
  email = EMAIL,
  currentUserId: Id<"users"> | null = userId,
) {
  return decideEmailIdentity(ctx, {
    existingUserId: userId,
    type: "verification",
    providerId: "email-otp",
    profile: { email, emailVerified: true },
    currentUserId,
  });
}

describe("conversion d'un invité", () => {
  test("la demande de code ne crée aucun compte et n'écrit pas l'adresse", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);

    const returned = await t.run(async (ctx) =>
      request(ctx, guestId, "  InVite@Example.Test  "),
    );
    expect(returned).toBe(guestId);

    const state = await t.run(async (ctx) => ({
      users: await ctx.db.query("users").collect(),
      languages: await ctx.db.query("userLanguages").collect(),
      stats: await ctx.db.query("userStats").collect(),
      customization: await ctx.db.query("userCustomization").collect(),
      xp: await ctx.db.query("weeklyXp").collect(),
      favorites: await ctx.db.query("slangFavorites").collect(),
      sessions: await ctx.db.query("learningSessions").collect(),
      achievements: await ctx.db.query("userAchievements").collect(),
    }));
    expect(state.users).toHaveLength(1);
    const user = state.users[0];
    expect(user._id).toBe(guestId);
    expect(user.email).toBeUndefined();
    expect(user.emailVerificationTime).toBeUndefined();
    expect(user.isAnonymous).toBe(true);
    expect(state.languages[0].userId).toBe(guestId);
    expect(state.stats[0].userId).toBe(guestId);
    expect(state.customization[0].userId).toBe(guestId);
    expect(state.xp[0].userId).toBe(guestId);
    expect(state.favorites[0].userId).toBe(guestId);
    expect(state.sessions[0].userId).toBe(guestId);
    expect(state.achievements[0].userId).toBe(guestId);
  });

  test("la vérification garde le MÊME userId et toutes les données", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const friendId = await t.run(async (ctx) => {
      const friend = await ctx.db.insert("users", { isAnonymous: false });
      await ctx.db.insert("referrals", {
        referrerId: guestId,
        referredId: friend,
        createdAt: Date.now() - 86_400_000,
        rewarded: false,
      });
      return friend;
    });

    const verifiedId = await t.run(async (ctx) => verify(ctx, guestId));
    expect(verifiedId).toBe(guestId);

    const state = await t.run(async (ctx) => ({
      user: await ctx.db.get(guestId),
      users: await ctx.db.query("users").collect(),
      languages: await ctx.db.query("userLanguages").collect(),
      stats: await ctx.db.query("userStats").collect(),
      customization: await ctx.db.query("userCustomization").collect(),
      xp: await ctx.db.query("weeklyXp").collect(),
      favorites: await ctx.db.query("slangFavorites").collect(),
      sessions: await ctx.db.query("learningSessions").collect(),
      achievements: await ctx.db.query("userAchievements").collect(),
      referrals: await ctx.db.query("referrals").collect(),
    }));
    expect(state.users).toHaveLength(2); // l'invité + le filleul, jamais un doublon
    expect(state.user?._id).toBe(guestId);
    expect(state.user?.email).toBe(EMAIL);
    expect(state.user?.emailVerificationTime).toBeGreaterThan(0);
    expect(state.user?.isAnonymous).toBe(false);
    expect(state.user?.accountType).toBe("email");
    // L'état d'invitation est effacé : plus aucune invitation.
    expect(state.user?.guestProtectionPrompt).toBeUndefined();
    // Progression, langues, favoris et XP restent sur le même document.
    expect(state.languages[0].userId).toBe(guestId);
    expect(state.languages[0].xp).toBe(420);
    expect(state.stats[0].userId).toBe(guestId);
    expect(state.stats[0].totalXP).toBe(420);
    expect(state.customization[0].userId).toBe(guestId);
    expect(state.xp[0].userId).toBe(guestId);
    expect(state.favorites).toHaveLength(1);
    expect(state.favorites[0].userId).toBe(guestId);
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0].userId).toBe(guestId);
    expect(state.achievements).toHaveLength(1);
    expect(state.achievements[0].userId).toBe(guestId);
    expect(state.referrals).toHaveLength(1);
    expect(state.referrals[0].referrerId).toBe(guestId);
    expect(state.referrals[0].referredId).toBe(friendId);
  });

  test("le callback lit la session invitée et rend son userId", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const returned = await t
      .withIdentity({ subject: guestId })
      .run(async (ctx) =>
        resolveAuthUser(ctx, {
          existingUserId: null,
          type: "email",
          providerId: "email-otp",
          profile: { email: "session@example.test" },
        }),
      );
    expect(returned).toBe(guestId);
    const stored = await t.run(async (ctx) => await ctx.db.get(guestId));
    expect(stored?.isAnonymous).toBe(true);
    expect(stored?.email).toBeUndefined();
  });

  test("une double soumission est idempotente : un seul compte, même userId", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const first = await t.run(async (ctx) => verify(ctx, guestId));
    const second = await t.run(async (ctx) => verify(ctx, guestId));
    expect(first).toBe(guestId);
    expect(second).toBe(guestId);
    expect(await t.run(async (ctx) => (await ctx.db.query("users").collect()).length)).toBe(1);
    expect(
      await t.run(async (ctx) => (await ctx.db.query("authAccounts").collect()).length),
    ).toBe(1);
  });

  test("un compte déjà protégé n'est jamais reclassé invité", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await t.run(async (ctx) => verify(ctx, guestId));

    // Une seconde demande pour une AUTRE adresse ne réécrit pas l'identité.
    const error = await t
      .run(async (ctx) => request(ctx, guestId, "autre@example.test"))
      .then(
        () => null,
        (err: unknown) => err,
      );
    expect(String(error)).toMatch(/email_conversion_not_allowed/);
    const user = await t.run(async (ctx) => await ctx.db.get(guestId));
    expect(user?.email).toBe(EMAIL);
    expect(user?.accountType).toBe("email");
  });
});

describe("adresse déjà associée", () => {
  test("une adresse liée à un autre compte est refusée, sans fusion ni écrasement", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const ownerId = await t.run(async (ctx) => {
      const owner = await ctx.db.insert("users", {
        email: EMAIL,
        emailVerificationTime: Date.now() - 86_400_000,
        isAnonymous: false,
        accountType: "email",
        displayName: "Compte existant",
      });
      await ctx.db.insert("authAccounts", {
        userId: owner,
        provider: "email-otp",
        providerAccountId: EMAIL,
      });
      return owner;
    });

    const error = await t
      .run(async (ctx) => request(ctx, guestId))
      .then(
        () => null,
        (err: unknown) => err,
      );
    expect(String(error)).toMatch(/email_already_registered/);

    const state = await t.run(async (ctx) => ({
      guest: await ctx.db.get(guestId),
      owner: await ctx.db.get(ownerId),
      users: await ctx.db.query("users").collect(),
    }));
    expect(state.users).toHaveLength(2);
    expect(state.guest?.isAnonymous).toBe(true);
    expect(state.guest?.email).toBeUndefined();
    expect(state.owner?.email).toBe(EMAIL);
    expect(state.owner?.displayName).toBe("Compte existant");
  });

  test("une session invitée ne bascule jamais vers le compte d'une autre adresse", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const ownerId = await t.run(async (ctx) =>
      ctx.db.insert("users", { email: "autre@example.test", isAnonymous: false }),
    );
    const error = await t
      .run(async (ctx) =>
        decideEmailIdentity(ctx, {
          existingUserId: ownerId,
          type: "verification",
          providerId: "email-otp",
          profile: { email: "autre@example.test", emailVerified: true },
          currentUserId: guestId,
        }),
      )
      .then(
        () => null,
        (err: unknown) => err,
      );
    expect(String(error)).toMatch(/email_already_registered/);
    const guest = await t.run(async (ctx) => await ctx.db.get(guestId));
    expect(guest?.isAnonymous).toBe(true);
    expect(guest?.email).toBeUndefined();
  });
});

describe("refus et cas limites", () => {
  test("un compte staff, test, démo ou e-mail ne peut pas être converti", async () => {
    const t = makeApp();
    for (const seed of [
      { isAnonymous: true, role: "member" as const, accountType: "staff" as const },
      { isAnonymous: true, accountType: "test" as const },
      { isAnonymous: true, accountType: "demo" as const, isDemo: true },
      { isAnonymous: false, accountType: "email" as const, email: "d@e.test" },
    ]) {
      const userId = await t.run(async (ctx) =>
        ctx.db.insert("users", seed),
      );
      const error = await t
        .run(async (ctx) => request(ctx, userId, `libre-${userId}@example.test`))
        .then(
          () => null,
          (err: unknown) => err,
        );
      expect(String(error), JSON.stringify(seed)).toMatch(
        /email_conversion_not_allowed/,
      );
    }
  });

  test("une adresse invalide est refusée sans écriture", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const error = await t
      .run(async (ctx) => request(ctx, guestId, "pas-une-adresse"))
      .then(
        () => null,
        (err: unknown) => err,
      );
    expect(String(error)).toMatch(/email_invalid/);
    const user = await t.run(async (ctx) => await ctx.db.get(guestId));
    expect(user?.email).toBeUndefined();
  });

  test("une adresse non normalisée est refusée par le parcours", async () => {
    // Le contrôle est dans `emailLogin.signInWithEmailCode` et dans
    // `emailOtp.authorize` ; il est testé ici via la même règle pure.
    const { isValidEmail, normalizeEmail } = await import(
      "../src/lib/emailAddress"
    );
    expect(isValidEmail("InVite@Example.Test")).toBe(false);
    expect(isValidEmail(normalizeEmail("  InVite@Example.Test  "))).toBe(true);
  });

  test("l'inscription e-mail sans session crée UN compte, sans adresse avant vérification", async () => {
    const t = makeApp();
    const createdId = await t.run(async (ctx) =>
      decideEmailIdentity(ctx, {
        existingUserId: null,
        type: "email",
        providerId: "email-otp",
        profile: { email: "nouveau@example.test" },
        currentUserId: null,
      }),
    );
    const pending = await t.run(async (ctx) => await ctx.db.get(createdId));
    expect(pending?.email).toBeUndefined();
    expect(await t.run(async (ctx) => (await ctx.db.query("users").collect()).length)).toBe(1);

    const verifiedId = await t.run(async (ctx) =>
      verify(ctx, createdId, "nouveau@example.test", null),
    );
    expect(verifiedId).toBe(createdId);
    const stored = await t.run(async (ctx) => await ctx.db.get(createdId));
    expect(stored?.email).toBe("nouveau@example.test");
    expect(stored?.emailVerificationTime).toBeGreaterThan(0);
    expect(stored?.accountType).toBe("email");
  });

  test("une connexion e-mail sans session retrouve le compte existant", async () => {
    const t = makeApp();
    const ownerId = await t.run(async (ctx) =>
      ctx.db.insert("users", {
        email: EMAIL,
        emailVerificationTime: Date.now() - 86_400_000,
        isAnonymous: false,
        accountType: "email",
      }),
    );
    const returned = await t.run(async (ctx) =>
      verify(ctx, ownerId, EMAIL, null),
    );
    expect(returned).toBe(ownerId);
    expect(await t.run(async (ctx) => (await ctx.db.query("users").collect()).length)).toBe(1);
  });

  test("le fournisseur anonyme crée toujours un compte marqué isAnonymous", async () => {
    const t = makeApp();
    const userId = await t.run(async (ctx) =>
      decideEmailIdentity(ctx, {
        existingUserId: null,
        type: "credentials",
        providerId: "anonymous",
        profile: { isAnonymous: true },
        currentUserId: null,
      }),
    );
    const user = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(user?.isAnonymous).toBe(true);
    expect(user?.email).toBeUndefined();
  });
});
