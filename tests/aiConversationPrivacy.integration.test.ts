/**
 * CONVERSATION IA — le pool d'argot est privé.
 *
 * `getPoolFor` répond au panneau latéral et au moteur de conversation. Il
 * lisait auparavant n'importe quelle conversation à partir de son seul
 * identifiant, sans identité ni propriété : un compte pouvait lire les
 * expressions ciblées d'un autre (et la query répondait même déconnectée).
 *
 * Ce test exécute la vraie query dans `convex-test` avec deux comptes :
 * propriétaire → pool complet ; autre compte → [] ; anonyme → [].
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "aiConversationStore.ts": () => import("../src/convex/aiConversationStore"),
  "gamification.ts": () => import("../src/convex/gamification"),
  "notifications.ts": () => import("../src/convex/notifications"),
  "leaderboard.ts": () => import("../src/convex/leaderboard"),
  "achievementProgress.ts": () => import("../src/convex/achievementProgress"),
  "referrals.ts": () => import("../src/convex/referrals"),
};

const makeApp = () => convexTest(schema, modules);

async function seedConversation(t: ReturnType<typeof makeApp>) {
  return await t.run(async (ctx) => {
    const owner = await ctx.db.insert("users", { name: "Propriétaire" });
    const other = await ctx.db.insert("users", { name: "Autre" });
    const conversationId = await ctx.db.insert("aiConversations", {
      userId: owner,
      characterId: "baba_street",
      scenarioId: "market",
      language: "en",
      messages: [
        { role: "assistant", content: "Yo, bienvenue.", timestamp: Date.now() },
      ],
      startedAt: Date.now(),
      xpEarned: 0,
      expressionsUsed: [],
      status: "active",
      objectives: [],
      pool: [
        { expression: "deadass", meaning: "vraiment" },
        { expression: "no cap", meaning: "sans mentir" },
      ],
      qualitySum: 0,
      qualityCount: 0,
    });
    return { owner, other, conversationId };
  });
}

describe("aiConversationStore.getPoolFor", () => {
  test("le propriétaire reçoit son pool", async () => {
    const t = makeApp();
    const seeded = await seedConversation(t);
    const pool = await t
      .withIdentity({ subject: seeded.owner })
      .query(api.aiConversationStore.getPoolFor, {
        conversationId: seeded.conversationId,
      });
    expect(pool.map((entry) => entry.expression)).toEqual(["deadass", "no cap"]);
  });

  test("un autre compte ne lit rien", async () => {
    const t = makeApp();
    const seeded = await seedConversation(t);
    const pool = await t
      .withIdentity({ subject: seeded.other })
      .query(api.aiConversationStore.getPoolFor, {
        conversationId: seeded.conversationId,
      });
    expect(pool).toEqual([]);
  });

  test("sans identité, la query ne révèle rien", async () => {
    const t = makeApp();
    const seeded = await seedConversation(t);
    const pool = await t.query(api.aiConversationStore.getPoolFor, {
      conversationId: seeded.conversationId,
    });
    expect(pool).toEqual([]);
  });
});
