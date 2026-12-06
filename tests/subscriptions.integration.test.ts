/**
 * PREMIUM — matrice d'accès, sans prestataire ni paiement.
 *
 * `isPremiumFor` est l'unique règle qui décide d'un accès payant. Ce fichier
 * fige les cinq états et les trois cas de date (future, passée, absente) :
 * un abonnement annulé ou en recouvrement garde l'accès jusqu'à sa fin
 * connue ; une date ABSENTE ne prouve aucune période payée et ferme donc
 * l'accès (fail-closed) ; seul `expired` ferme immédiatement.
 *
 * `getMyPremiumStatus` est aussi exécuté dans `convex-test` pour vérifier
 * qu'il choisit le dernier abonnement, ne lit que celui du compte connecté
 * et n'invente pas de droit sans ligne.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";
import {
  isPremiumFor,
  normalizeStatus,
  type PremiumStatus,
} from "../src/convex/subscriptions";

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

describe("isPremiumFor — matrice des cinq états", () => {
  const cases: Array<[PremiumStatus, number | undefined, boolean]> = [
    ["active", undefined, true],
    ["active", NOW - DAY, true],
    ["trialing", undefined, true],
    ["trialing", NOW + DAY, true],
    ["cancelled", NOW + DAY, true],
    ["cancelled", NOW - 1, false],
    ["cancelled", undefined, false],
    ["past_due", NOW + DAY, true],
    ["past_due", NOW - 1, false],
    ["past_due", undefined, false],
    ["expired", undefined, false],
    ["expired", NOW + DAY, false],
  ];

  for (const [status, end, expected] of cases) {
    test(`${status} · fin=${end === undefined ? "absente" : end - NOW} ms → ${expected}`, () => {
      expect(isPremiumFor(status, end, NOW)).toBe(expected);
    });
  }
});

describe("normalizeStatus", () => {
  const cases: Array<[string | null | undefined, PremiumStatus]> = [
    ["active", "active"],
    ["on_trial", "trialing"],
    ["trialing", "trialing"],
    ["past_due", "past_due"],
    ["unpaid", "past_due"],
    ["cancelled", "cancelled"],
    ["paused", "cancelled"],
    ["expired", "expired"],
    ["inconnu", "expired"],
    [null, "expired"],
    [undefined, "expired"],
  ];
  for (const [raw, expected] of cases) {
    test(`${String(raw)} → ${expected}`, () => {
      expect(normalizeStatus(raw)).toBe(expected);
    });
  }
});

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "subscriptions.ts": () => import("../src/convex/subscriptions"),
};

const makeApp = () => convexTest(schema, modules);
type App = ReturnType<typeof makeApp>;

async function seedUser(t: App, name: string): Promise<Id<"users">> {
  return await t.run(async (ctx) => ctx.db.insert("users", { name }));
}

async function insertSubscription(
  t: App,
  userId: Id<"users">,
  overrides: Partial<{
    status: PremiumStatus;
    lemonSqueezyStatus: string;
    lemonSqueezySubscriptionId: string;
    currentPeriodEnd: number;
    updatedAt: number;
    testMode: boolean;
    variantId: string;
  }> = {},
): Promise<Id<"subscriptions">> {
  return await t.run(async (ctx) =>
    ctx.db.insert("subscriptions", {
      userId,
      status: overrides.status ?? "active",
      lemonSqueezyStatus: overrides.lemonSqueezyStatus ?? "active",
      lemonSqueezySubscriptionId:
        overrides.lemonSqueezySubscriptionId ?? `sub_${Math.random()}`,
      currentPeriodEnd: overrides.currentPeriodEnd,
      updatedAt: overrides.updatedAt ?? NOW,
      createdAt: NOW - DAY,
      testMode: overrides.testMode,
      variantId: overrides.variantId,
    }),
  );
}

describe("getMyPremiumStatus", () => {
  test("sans abonnement : gratuit explicite, pas une erreur", async () => {
    const t = makeApp();
    const user = await seedUser(t, "Gratuit");
    const state = await t
      .withIdentity({ subject: user })
      .query(api.subscriptions.getMyPremiumStatus, {});
    expect(state).toEqual({
      isPremium: false,
      status: null,
      lemonSqueezyStatus: null,
      variantId: null,
      currentPeriodEnd: null,
      trialEndsAt: null,
      testMode: false,
      hasSubscription: false,
    });
  });

  test("choisit l'abonnement le plus récemment mis à jour", async () => {
    const t = makeApp();
    const user = await seedUser(t, "Deux abonnements");
    await insertSubscription(t, user, {
      status: "expired",
      updatedAt: NOW - DAY,
      lemonSqueezySubscriptionId: "sub_old",
    });
    await insertSubscription(t, user, {
      status: "cancelled",
      currentPeriodEnd: Date.now() + 7 * DAY,
      updatedAt: NOW,
      testMode: true,
      variantId: "variant_test",
      lemonSqueezySubscriptionId: "sub_new",
    });
    const state = await t
      .withIdentity({ subject: user })
      .query(api.subscriptions.getMyPremiumStatus, {});
    expect(state.isPremium).toBe(true);
    expect(state.status).toBe("cancelled");
    expect(state.hasSubscription).toBe(true);
    expect(state.testMode).toBe(true);
    expect(state.variantId).toBe("variant_test");
    expect(state.currentPeriodEnd).toBeGreaterThan(Date.now());
  });

  test("une date passée ferme l'accès, mais l'abonnement reste visible", async () => {
    const t = makeApp();
    const user = await seedUser(t, "Expiré");
    await insertSubscription(t, user, {
      status: "cancelled",
      currentPeriodEnd: Date.now() - DAY,
    });
    const state = await t
      .withIdentity({ subject: user })
      .query(api.subscriptions.getMyPremiumStatus, {});
    expect(state.isPremium).toBe(false);
    expect(state.hasSubscription).toBe(true);
    expect(state.status).toBe("cancelled");
  });

  test("isolation : le statut d'un compte ne fuit pas vers un autre", async () => {
    const t = makeApp();
    const premium = await seedUser(t, "Premium");
    const free = await seedUser(t, "Gratuit");
    await insertSubscription(t, premium, { status: "active" });

    expect(
      (
        await t
          .withIdentity({ subject: premium })
          .query(api.subscriptions.getMyPremiumStatus, {})
      ).isPremium,
    ).toBe(true);
    expect(
      (
        await t
          .withIdentity({ subject: free })
          .query(api.subscriptions.getMyPremiumStatus, {})
      ).isPremium,
    ).toBe(false);
    expect(
      (
        await t
          .query(api.subscriptions.getMyPremiumStatus, {})
      ).isPremium,
    ).toBe(false);
  });
});
