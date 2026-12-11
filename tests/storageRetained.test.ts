/**
 * P036.4 — RÉEXAMEN MANUEL DE LA FILE `retained`.
 *
 * Une ligne `retained` signifie qu'une référence vivait encore au moment
 * de la suppression. Elle n'est jamais retraitée automatiquement. La
 * procédure `recheckRetainedStorageDeletions` est la seule porte de retour
 * vers `pending` : elle relit TOUTES les références, ne supprime aucun
 * blob, et exige le verrou destructif global.
 *
 * `convex-test` : base en mémoire, aucun stockage réel, aucune donnée
 * réelle. Les blobs sont des objets en mémoire du harnais de test.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";

import schema from "../src/convex/schema";
import { internal } from "../src/convex/_generated/api";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "guestCleanup.ts": () => import("../src/convex/guestCleanup"),
  "accountClassification.ts": () => import("../src/convex/accountClassification"),
};

function makeApp() {
  return convexTest(schema, modules);
}
type App = ReturnType<typeof makeApp>;

async function enableDestructive(t: App) {
  await t.run(async (ctx) => {
    await ctx.db.insert("guestCleanupConfig", {
      key: "purge",
      destructiveEnabled: true,
      updatedAt: Date.now(),
      updatedBy: "test",
      reason: "test P036.4",
    });
  });
}

async function seedRetained(t: App, withReference: boolean) {
  return await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      isAnonymous: true,
      accountType: "guest",
    });
    const storageId = await ctx.storage.store(new Blob(["blob P036.4"]));
    await ctx.db.insert("storageDeletions", {
      storageId,
      userId,
      requestedAt: Date.now(),
      status: "retained",
      retainedAt: Date.now(),
    });
    let mediaId: string | null = null;
    if (withReference) {
      mediaId = await ctx.db.insert("userMedia", {
        userId,
        language: "en",
        title: "référence vivante",
        sourceName: "test",
        mediaType: "audio",
        storageId,
        status: "completed",
      });
    }
    return { storageId, mediaId };
  });
}

describe("P036.4 — file retained", () => {
  test("une référence encore vivante garde le blob et la ligne", async () => {
    const t = makeApp();
    await enableDestructive(t);
    const { storageId } = await seedRetained(t, true);

    const result = await t.mutation(
      internal.guestCleanup.recheckRetainedStorageDeletions,
      {},
    );
    expect(result.stillReferenced).toBe(1);
    expect(result.requeued).toBe(0);

    const row = await t.run(async (ctx) =>
      (await ctx.db.query("storageDeletions").collect())[0],
    );
    expect(row.status).toBe("retained");
    expect(await t.run(async (ctx) => (await ctx.storage.get(storageId)) !== null)).toBe(
      true,
    );
  });

  test("une référence disparue repasse pending, sans suppression immédiate", async () => {
    const t = makeApp();
    await enableDestructive(t);
    const { storageId, mediaId } = await seedRetained(t, true);
    await t.run(async (ctx) => {
      await ctx.db.delete(mediaId as never);
    });

    const result = await t.mutation(
      internal.guestCleanup.recheckRetainedStorageDeletions,
      {},
    );
    expect(result.requeued).toBe(1);

    // Le réexamen ne supprime RIEN : il remet dans la file normale.
    const row = await t.run(async (ctx) =>
      (await ctx.db.query("storageDeletions").collect())[0],
    );
    expect(row.status).toBe("pending");
    expect(await t.run(async (ctx) => (await ctx.storage.get(storageId)) !== null)).toBe(
      true,
    );

    // Le processeur normal refait sa propre relecture et confirme la
    // suppression du stockage.
    const processed = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      {},
    );
    expect(processed.completed).toBe(1);
    expect(await t.run(async (ctx) => await ctx.storage.get(storageId))).toBe(
      null,
    );
  });

  test("une référence recréée après le réexamen est encore protégée", async () => {
    const t = makeApp();
    await enableDestructive(t);
    const { storageId } = await seedRetained(t, false);
    const row = await t.run(async (ctx) =>
      (await ctx.db.query("storageDeletions").collect())[0],
    );
    // Pas de référence : le réexamen remet en file.
    const recheck = await t.mutation(
      internal.guestCleanup.recheckRetainedStorageDeletions,
      {},
    );
    expect(recheck.requeued).toBe(1);

    // Course simulée : une nouvelle référence apparaît entre les deux
    // passages. Le processeur la relit et remet la ligne en `retained`.
    await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        isAnonymous: true,
        accountType: "guest",
      });
      await ctx.db.insert("userMedia", {
        userId,
        language: "en",
        title: "référence recréée",
        sourceName: "test",
        mediaType: "audio",
        storageId: row.storageId,
        status: "completed",
      });
    });
    const processed = await t.mutation(
      internal.guestCleanup.processStorageDeletions,
      {},
    );
    expect(processed.retained).toBe(1);
    const after = await t.run(async (ctx) =>
      (await ctx.db.query("storageDeletions").collect())[0],
    );
    expect(after.status).toBe("retained");
    expect(await t.run(async (ctx) => (await ctx.storage.get(storageId)) !== null)).toBe(
      true,
    );
  });

  test("sans verrou destructif, le réexamen ne change rien", async () => {
    const t = makeApp();
    const { storageId } = await seedRetained(t, false);
    const error = await t
      .mutation(internal.guestCleanup.recheckRetainedStorageDeletions, {})
      .then(
        () => null,
        (reason: unknown) => reason,
      );
    expect(String(error)).toMatch(/guest_cleanup_destructive_disabled/);

    const row = await t.run(async (ctx) =>
      (await ctx.db.query("storageDeletions").collect())[0],
    );
    expect(row.status).toBe("retained");
    expect(await t.run(async (ctx) => (await ctx.storage.get(storageId)) !== null)).toBe(
      true,
    );
  });
});
