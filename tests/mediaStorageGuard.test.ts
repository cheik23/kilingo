/**
 * P036.4 — la garde d'écriture est exercée par SON VRAI POINT D'ENTRÉE.
 *
 * Les tests de `guestCleanup.integration.test.ts` appellent directement
 * `assertStorageNotQueuedForDeletion`. Ici, `media.createMedia` est la
 * mutation publique qui transforme un `storageId` en nouvelle référence :
 * elle doit refuser avant toute insertion, avant le quota, et sans planifier
 * de pipeline. Base en mémoire `convex-test`, aucun backend réel.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";

import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "media.ts": () => import("../src/convex/media"),
  "guestCleanup.ts": () => import("../src/convex/guestCleanup"),
  "accountClassification.ts": () => import("../src/convex/accountClassification"),
  "premium.ts": () => import("../src/convex/premium"),
  "subscriptions.ts": () => import("../src/convex/subscriptions"),
  "subtitles.ts": () => import("../src/convex/subtitles"),
  "mediaResolver.ts": () => import("../src/convex/mediaResolver"),
};

function makeApp() {
  return convexTest(schema, modules);
}

type App = ReturnType<typeof makeApp>;

async function seedGuest(t: App) {
  return await t.run(async (ctx) =>
    ctx.db.insert("users", { isAnonymous: true, accountType: "guest" }),
  );
}

describe("P036.4 — garde d'écriture de media.createMedia", () => {
  test("un blob en file ne peut pas devenir une nouvelle référence", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob(["audio"])),
    );
    await t.run(async (ctx) => {
      await ctx.db.insert("storageDeletions", {
        storageId,
        requestedAt: Date.now(),
        status: "pending",
      });
    });

    const error = await t
      .withIdentity({ subject: userId })
      .mutation(api.media.createMedia, {
        language: "en",
        title: "refus attendu",
        sourceName: "test",
        mediaType: "audio",
        storageId,
        deferPipeline: true,
      })
      .then(
        () => null,
        (reason: unknown) => reason,
      );

    expect(String(error)).toMatch(/media_storage_scheduled_for_deletion/);
    const media = await t.run(async (ctx) =>
      ctx.db.query("userMedia").collect(),
    );
    expect(media).toHaveLength(0);
  });
});
