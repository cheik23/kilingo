/**
 * PARRAINAGE — vraies mutations `referrals:*` dans `convex-test`.
 *
 * Couvert sans déploiement :
 *  · un code valide crée UNE ligne, une seconde tentative est idempotente ;
 *  · l'auto-parrainage est refusé ;
 *  · un code malformé renvoie `invalid_referral` (et ne lève plus) ;
 *  · un parrain au plafond (50) refuse un nouveau filleul ;
 *  · `getMyReferrals` ne montre que ses propres filleuls et relit le pseudo
 *    `displayName` des invités.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";
import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "referrals.ts": () => import("../src/convex/referrals"),
  "gamification.ts": () => import("../src/convex/gamification"),
  "notifications.ts": () => import("../src/convex/notifications"),
  "leaderboard.ts": () => import("../src/convex/leaderboard"),
  "achievementProgress.ts": () => import("../src/convex/achievementProgress"),
};

const makeApp = () => convexTest(schema, modules);
type App = ReturnType<typeof makeApp>;

async function makeUser(
  t: App,
  name: string,
  extra: { displayName?: string } = {},
): Promise<Id<"users">> {
  return await t.run(async (ctx) =>
    ctx.db.insert("users", { name, ...extra }),
  );
}

describe("referrals.trackReferral", () => {
  test("code valide, idempotence et lecture par le parrain", async () => {
    const t = makeApp();
    const referrer = await makeUser(t, "Parrain");
    const referred = await makeUser(t, "Filleul", {
      displayName: "Pseudo Filleul",
    });
    const asReferred = t.withIdentity({ subject: referred });

    expect(
      await asReferred.mutation(api.referrals.trackReferral, {
        refCode: referrer,
      }),
    ).toEqual({ ok: true, alreadyTracked: false });
    expect(
      await asReferred.mutation(api.referrals.trackReferral, {
        refCode: referrer,
      }),
    ).toEqual({ ok: true, alreadyTracked: true });

    const rows = await t.run(async (ctx) => await ctx.db.query("referrals").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0].referrerId).toBe(referrer);
    expect(rows[0].referredId).toBe(referred);
    expect(rows[0].rewarded).toBe(false);

    const mine = await t
      .withIdentity({ subject: referrer })
      .query(api.referrals.getMyReferrals, {});
    expect(mine.totalFriends).toBe(1);
    expect(mine.friends[0].name).toBe("Pseudo Filleul");
    expect(mine.inviteCode).toBe(referrer);
  });

  test("auto-parrainage refusé", async () => {
    const t = makeApp();
    const user = await makeUser(t, "Seul");
    const result = await t
      .withIdentity({ subject: user })
      .mutation(api.referrals.trackReferral, { refCode: user });
    expect(result).toEqual({ ok: false, reason: "self_referral" });
  });

  test("code malformé : refus explicite, aucune exception", async () => {
    const t = makeApp();
    const referred = await makeUser(t, "Filleul");
    const result = await t
      .withIdentity({ subject: referred })
      .mutation(api.referrals.trackReferral, { refCode: "pas-un-identifiant" });
    expect(result).toEqual({ ok: false, reason: "invalid_referral" });
    expect(await t.run(async (ctx) => await ctx.db.query("referrals").collect())).toEqual([]);
  });

  test("code inconnu mais bien formé : invalid_referral", async () => {
    const t = makeApp();
    const referred = await makeUser(t, "Filleul");
    const result = await t
      .withIdentity({ subject: referred })
      .mutation(api.referrals.trackReferral, {
        refCode: "00000000000000000000000000000000",
      });
    expect(result).toEqual({ ok: false, reason: "invalid_referral" });
  });

  test("plafond de 50 filleuls : le lien reste valide mais n'accueille plus", async () => {
    const t = makeApp();
    const referrer = await makeUser(t, "Parrain");
    await t.run(async (ctx) => {
      for (let i = 0; i < 50; i += 1) {
        const referredId = await ctx.db.insert("users", { name: `F${i}` });
        await ctx.db.insert("referrals", {
          referrerId: referrer,
          referredId,
          createdAt: Date.now(),
          rewarded: false,
        });
      }
    });
    const newcomer = await makeUser(t, "Nouveau");
    const result = await t
      .withIdentity({ subject: newcomer })
      .mutation(api.referrals.trackReferral, { refCode: referrer });
    expect(result).toEqual({ ok: false, reason: "referrer_full" });
  });

  test("isolation : chaque parrain ne voit que ses filleuls", async () => {
    const t = makeApp();
    const a = await makeUser(t, "A");
    const b = await makeUser(t, "B");
    const friendsOfA = await makeUser(t, "Ami A");
    const friendsOfB = await makeUser(t, "Ami B");
    await t.run(async (ctx) => {
      await ctx.db.insert("referrals", {
        referrerId: a,
        referredId: friendsOfA,
        createdAt: 1,
        rewarded: true,
      });
      await ctx.db.insert("referrals", {
        referrerId: b,
        referredId: friendsOfB,
        createdAt: 2,
        rewarded: false,
      });
    });

    const mineA = await t
      .withIdentity({ subject: a })
      .query(api.referrals.getMyReferrals, {});
    expect(mineA.totalFriends).toBe(1);
    expect(mineA.friends.map((friend) => friend.id)).toEqual([friendsOfA]);
    expect(mineA.rewardedFriends).toBe(1);
    expect(mineA.gemsEarned).toBe(500);

    const mineB = await t
      .withIdentity({ subject: b })
      .query(api.referrals.getMyReferrals, {});
    expect(mineB.friends.map((friend) => friend.id)).toEqual([friendsOfB]);
    expect(mineB.rewardedFriends).toBe(0);
  });
});
