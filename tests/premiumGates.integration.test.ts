/**
 * VERROUS PREMIUM — comportement réel des gardes serveur.
 *
 * Sans Lemon Squeezy ni paiement : une ligne `subscriptions` suffit à
 * changer la formule. On exerce les fonctions qui décident réellement d'un
 * accès :
 *   · `guardCharacters` : deux personnages gratuits, les autres verrouillés,
 *     aucun verrou pour un abonné actif ;
 *   · `guardShadowQuota` : cinq analyses gratuites par jour, la sixième
 *     lève `quota_shadow`, un abonné actif n'est jamais bloqué ;
 *   · `activeLanguageCap` : 1 langue pour un compte neuf, 2 pour un Premium
 *     ou un compte qui avait déjà 2 langues avant le verrou.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";
import {
  FREE_AI_CHARACTER_IDS,
  FREE_SHADOW_PER_DAY,
  activeLanguageCap,
} from "../src/lib/premiumLimits";
import {
  guardCharacters,
  guardShadowQuota,
  SHADOW_QUOTA_ERROR,
} from "../src/convex/premium";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "premium.ts": () => import("../src/convex/premium"),
  "subscriptions.ts": () => import("../src/convex/subscriptions"),
  "learning.ts": () => import("../src/convex/learning"),
  "aiConversation.ts": () => import("../src/convex/aiConversation"),
};

const makeApp = () => convexTest(schema, modules);
type App = ReturnType<typeof makeApp>;

async function makeUser(t: App, name: string): Promise<Id<"users">> {
  return await t.run(async (ctx) => ctx.db.insert("users", { name }));
}

async function makePremium(t: App, userId: Id<"users">): Promise<void> {
  await t.run(async (ctx) =>
    ctx.db.insert("subscriptions", {
      userId,
      status: "active",
      lemonSqueezyStatus: "active",
      lemonSqueezySubscriptionId: `sub_${userId}`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }),
  );
}

describe("guardCharacters", () => {
  test("gratuit : seuls les deux personnages offerts sont ouverts", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Gratuit");
    const locked = await t.run(async (ctx) => [
      ...(await guardCharacters(ctx, user, [
        ...FREE_AI_CHARACTER_IDS,
        "other_1",
        "other_2",
      ])),
    ]);
    expect(locked.sort()).toEqual(["other_1", "other_2"]);
  });

  test("Premium actif : aucun personnage verrouillé", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Premium");
    await makePremium(t, user);
    const locked = await t.run(async (ctx) => [
      ...(await guardCharacters(ctx, user, [
        ...FREE_AI_CHARACTER_IDS,
        "other_1",
      ])),
    ]);
    expect(locked).toEqual([]);
  });

  test("sans identité : la garde ne verrouille rien (le point d'entrée refuse avant)", async () => {
    const t = makeApp();
    const locked = await t.run(async (ctx) => [
      ...(await guardCharacters(ctx, null, ["other_1"])),
    ]);
    expect(locked).toEqual([]);
  });
});

describe("guardShadowQuota", () => {
  test("gratuit : cinq créneaux puis quota_shadow, sans consommation du sixième", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Gratuit Shadow");
    for (let i = 0; i < FREE_SHADOW_PER_DAY; i += 1) {
      await t.run((ctx) => guardShadowQuota(ctx, user));
    }
    await expect(
      t.run((ctx) => guardShadowQuota(ctx, user)),
    ).rejects.toThrow(SHADOW_QUOTA_ERROR);

    const rows = await t.run(async (ctx) =>
      ctx.db.query("shadowQuota").collect(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].used).toBe(FREE_SHADOW_PER_DAY);
  });

  test("Premium actif : jamais bloqué au-delà du quota gratuit", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Premium Shadow");
    await makePremium(t, user);
    for (let i = 0; i < FREE_SHADOW_PER_DAY + 3; i += 1) {
      await t.run((ctx) => guardShadowQuota(ctx, user));
    }
    const rows = await t.run(async (ctx) =>
      ctx.db.query("shadowQuota").collect(),
    );
    expect(rows[0].used).toBe(FREE_SHADOW_PER_DAY + 3);
  });

  test("anonyme : la garde laisse passer (surface publique déjà limitée)", async () => {
    const t = makeApp();
    await t.run((ctx) => guardShadowQuota(ctx, null));
  });

  test("changer de fuseau après usage n'ouvre pas un second quota", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Fuseau");
    for (let i = 0; i < FREE_SHADOW_PER_DAY; i += 1) {
      await t.run((ctx) => guardShadowQuota(ctx, user));
    }
    const registered = await t
      .withIdentity({ subject: user })
      .mutation(api.premium.registerTimezone, {
        timezone: "Pacific/Kiritimati",
      });
    expect(registered.stored).toBe(false);
    await expect(
      t.run((ctx) => guardShadowQuota(ctx, user)),
    ).rejects.toThrow(SHADOW_QUOTA_ERROR);
  });
});

describe("activeLanguageCap", () => {
  test("compte neuf gratuit : une langue", () => {
    expect(activeLanguageCap(false, [])).toBe(1);
  });

  test("deux langues historiques : le gratuit les conserve", () => {
    expect(
      activeLanguageCap(false, [
        { language: "en", active: true },
        { language: "es", active: true },
      ]),
    ).toBe(2);
  });

  test("une activation récente ne fabrique pas de droit historique", () => {
    expect(
      activeLanguageCap(false, [
        { language: "en", active: true, activatedAt: 1 },
        { language: "es", active: true, activatedAt: 2 },
      ]),
    ).toBe(1);
  });

  test("Premium : la borne produit de deux langues", () => {
    expect(activeLanguageCap(true, [])).toBe(2);
    expect(
      activeLanguageCap(true, [{ language: "en", active: true }]),
    ).toBe(2);
  });
});

describe("handlers réels — le verrou n'est pas seulement un helper", () => {
  test("startConversation refuse un personnage verrouillé", async () => {
    const t = makeApp();
    const user = await makeUser(t, "IA gratuite");
    await expect(
      t.withIdentity({ subject: user }).mutation(
        api.aiConversation.startConversation,
        {
          characterId: "dj_vibes",
          scenarioId: "soiree_owambe",
          language: "en",
        },
      ),
    ).rejects.toThrow("character_locked");
    const conversations = await t.run(async (ctx) =>
      ctx.db.query("aiConversations").collect(),
    );
    expect(conversations).toHaveLength(0);
  });

  test("startConversation ouvre un personnage gratuit et persiste le fil", async () => {
    const t = makeApp();
    const user = await makeUser(t, "IA offerte");
    const result = await t.withIdentity({ subject: user }).mutation(
      api.aiConversation.startConversation,
      {
        characterId: "baba_street",
        scenarioId: "dans_danfo",
        language: "en",
      },
    );
    expect(result.conversationId).toBeTruthy();
    expect(result.firstMessage.length).toBeGreaterThan(10);
    const conversation = await t.run(async (ctx) =>
      ctx.db.get(result.conversationId),
    );
    expect(conversation?.userId).toBe(user);
    expect(conversation?.characterId).toBe("baba_street");
  });

  test("setFocus refuse deux langues à un compte gratuit, sans écriture", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Langues");
    await expect(
      t
        .withIdentity({ subject: user })
        .mutation(api.learning.setFocus, { languages: ["en", "es"] }),
    ).rejects.toThrow(/language_cap/);
    const rows = await t.run(async (ctx) =>
      ctx.db.query("userLanguages").collect(),
    );
    expect(rows).toHaveLength(0);
  });

  test("setFocus accepte une langue gratuite puis deux avec Premium actif", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Langues Premium");
    await t
      .withIdentity({ subject: user })
      .mutation(api.learning.setFocus, { languages: ["en"] });
    await makePremium(t, user);
    await t
      .withIdentity({ subject: user })
      .mutation(api.learning.setFocus, { languages: ["en", "es"] });
    const rows = await t.run(async (ctx) =>
      ctx.db.query("userLanguages").collect(),
    );
    expect(rows.filter((row) => row.active)).toHaveLength(2);
  });
});

test("getShadowQuota reflète la formule et le quota restant", async () => {
  const t = makeApp();
  const user = await makeUser(t, "Quota");
  const state = await t
    .withIdentity({ subject: user })
    .query(api.premium.getShadowQuota, {});
  expect(state.isPremium).toBe(false);
  expect(state.limit).toBe(FREE_SHADOW_PER_DAY);
});
