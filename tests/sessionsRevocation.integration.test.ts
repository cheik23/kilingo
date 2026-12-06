/**
 * RÉVOCATION DE SESSION — intégration réelle (`convex-test`, base en mémoire).
 *
 * `sessions:revokeAll` a remplacé un `auth:signOut` silencieusement inopérant.
 * Ce fichier prouve les propriétés qui comptent pour la sécurité, sans
 * contact avec un déploiement :
 *
 *  1. toutes les sessions du compte appelant sont supprimées, avec TOUS
 *     leurs jetons de rafraîchissement (y compris les jetons tournés) ;
 *  2. les sessions et jetons d'un AUTRE compte restent intacts ;
 *  3. un appel sans identité ne supprime rien et renvoie 0 ;
 *  4. un second appel est idempotent (0) ;
 *  5. la suppression est bornée par l'index `userId` : le compte ne peut pas
 *     révoquer une session dont il n'est pas propriétaire.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "sessions.ts": () => import("../src/convex/sessions"),
};

function makeApp() {
  return convexTest(schema, modules);
}

type App = ReturnType<typeof makeApp>;

type Seeded = {
  alice: Id<"users">;
  bob: Id<"users">;
  aliceSessions: Id<"authSessions">[];
  bobSession: Id<"authSessions">;
  aliceTokens: Id<"authRefreshTokens">[];
  bobTokens: Id<"authRefreshTokens">[];
};

async function seedTwoAccounts(t: App): Promise<Seeded> {
  return await t.run(async (ctx) => {
    const alice = await ctx.db.insert("users", { name: "Alice" });
    const bob = await ctx.db.insert("users", { name: "Bob" });
    const expirationTime = Date.now() + 30 * 86_400_000;

    const aliceSessions = [
      await ctx.db.insert("authSessions", { userId: alice, expirationTime }),
      await ctx.db.insert("authSessions", { userId: alice, expirationTime }),
    ];
    const bobSession = await ctx.db.insert("authSessions", {
      userId: bob,
      expirationTime,
    });

    // Alice : un jeton actif + un jeton « tourné » (chaîne parent/enfant),
    // exactement la forme que laisse un refresh réussi.
    const aliceParent = await ctx.db.insert("authRefreshTokens", {
      sessionId: aliceSessions[0],
      expirationTime,
    });
    const aliceTokens = [
      aliceParent,
      await ctx.db.insert("authRefreshTokens", {
        sessionId: aliceSessions[0],
        expirationTime,
        parentRefreshTokenId: aliceParent,
      }),
      await ctx.db.insert("authRefreshTokens", {
        sessionId: aliceSessions[1],
        expirationTime,
      }),
    ];
    const bobTokens = [
      await ctx.db.insert("authRefreshTokens", {
        sessionId: bobSession,
        expirationTime,
      }),
    ];

    return { alice, bob, aliceSessions, bobSession, aliceTokens, bobTokens };
  });
}

async function readAuthState(t: App) {
  return await t.run(async (ctx) => ({
    sessions: await ctx.db.query("authSessions").collect(),
    tokens: await ctx.db.query("authRefreshTokens").collect(),
  }));
}

describe("sessions:revokeAll", () => {
  test("révoque toutes les sessions du compte, jetons tournés compris", async () => {
    const t = makeApp();
    const seeded = await seedTwoAccounts(t);

    const result = await t
      .withIdentity({ subject: seeded.alice })
      .mutation(api.sessions.revokeAll, {});
    expect(result).toEqual({ revoked: 2 });

    const state = await readAuthState(t);
    expect(state.sessions.map((s) => s._id)).toEqual([seeded.bobSession]);
    expect(state.tokens.map((token) => token._id)).toEqual(seeded.bobTokens);
    expect(
      state.tokens.some((token) =>
        seeded.aliceTokens.includes(token._id),
      ),
      "un jeton d'Alice a survécu à la révocation",
    ).toBe(false);
  });

  test("un second appel est idempotent", async () => {
    const t = makeApp();
    const seeded = await seedTwoAccounts(t);
    const asAlice = t.withIdentity({ subject: seeded.alice });

    expect(await asAlice.mutation(api.sessions.revokeAll, {})).toEqual({
      revoked: 2,
    });
    expect(await asAlice.mutation(api.sessions.revokeAll, {})).toEqual({
      revoked: 0,
    });
  });

  test("sans identité : zéro révocation, aucune donnée touchée", async () => {
    const t = makeApp();
    const seeded = await seedTwoAccounts(t);
    const before = await readAuthState(t);

    const result = await t.mutation(api.sessions.revokeAll, {});
    expect(result).toEqual({ revoked: 0 });

    const after = await readAuthState(t);
    expect(after.sessions.map((s) => s._id).sort()).toEqual(
      before.sessions.map((s) => s._id).sort(),
    );
    expect(after.tokens.map((token) => token._id).sort()).toEqual(
      before.tokens.map((token) => token._id).sort(),
    );
    expect(after.tokens).toHaveLength(
      seeded.aliceTokens.length + seeded.bobTokens.length,
    );
  });

  test("Bob ne révoque jamais les sessions d'Alice", async () => {
    const t = makeApp();
    const seeded = await seedTwoAccounts(t);

    const result = await t
      .withIdentity({ subject: seeded.bob })
      .mutation(api.sessions.revokeAll, {});
    expect(result).toEqual({ revoked: 1 });

    const state = await readAuthState(t);
    expect(state.sessions.map((s) => s._id).sort()).toEqual(
      [...seeded.aliceSessions].sort(),
    );
    expect(state.tokens.map((token) => token._id).sort()).toEqual(
      [...seeded.aliceTokens].sort(),
    );
    expect(state.tokens.some((token) => seeded.bobTokens.includes(token._id))).toBe(
      false,
    );
  });
});
