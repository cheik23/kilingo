/**
 * URBAN DICTIONARY — l'échéance de l'Atlas borne aussi cet étage.
 *
 * `dynamicDict` passait `word` à `searchUrban` sans échéance : le connecteur
 * gardait son timeout fixe de 8 s, donc un étage UD démarré avec 900 ms
 * restants pouvait dépasser le budget de l'action. Ces tests exécutent les
 * VRAIES fonctions Convex (convex-test, base en mémoire, `fetch` simulé) :
 *
 *  1. échéance dépassée → aucun appel réseau, `null` immédiat ;
 *  2. service muet → la main est rendue à l'échéance, rien n'est mis en cache ;
 *  3. service disponible → définition renvoyée et mise en cache (non-régression) ;
 *  4. `lookupDynamic` rend `origin: "timeout"` dans le budget quand UD est muet.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";

import { api, internal } from "../src/convex/_generated/api";
import schema from "../src/convex/schema";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "dynamicDict.ts": () => import("../src/convex/dynamicDict"),
  "slang.ts": () => import("../src/convex/slang"),
  "slangSeed.ts": () => import("../src/convex/slangSeed"),
  "languages.ts": () => import("../src/convex/languages"),
  "lyricsCache.ts": () => import("../src/convex/lyricsCache"),
  "ovStudioEngine.ts": () => import("../src/convex/ovStudioEngine"),
  "connectors/urbanDictionary.ts": () =>
    import("../src/convex/connectors/urbanDictionary"),
  "connectors/groqTranslate.ts": () => import("../src/convex/connectors/groqTranslate"),
  "mediaUrlPolicy.ts": () => import("../src/convex/mediaUrlPolicy"),
};

const realFetch = globalThis.fetch;
let calls = 0;

/** fetch qui ne répond jamais mais respecte l'abandon (signal). */
function silentFetch(): void {
  globalThis.fetch = ((_url: unknown, init?: RequestInit) => {
    calls += 1;
    return new Promise<Response>((_, reject) => {
      const fallback = setTimeout(() => reject(new Error("fetch muet")), 10_000);
      init?.signal?.addEventListener("abort", () => {
        clearTimeout(fallback);
        reject(new DOMException("aborted", "AbortError"));
      });
    });
  }) as unknown as typeof fetch;
}

function jsonFetch(body: unknown): void {
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof fetch;
}

beforeEach(() => {
  calls = 0;
  // Aucun moteur de traduction configuré : la cascade tombe sur MyMemory.
  delete process.env.GROQ_API_KEY;
  delete process.env.TRANSLATE_LOCAL_URL;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("searchUrban — échéance de l'appelant", () => {
  test("échéance dépassée : aucun appel réseau, null immédiat", async () => {
    silentFetch();
    const t = convexTest(schema, modules);

    const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
      word: "zzqxdeadline",
      deadline: Date.now() - 1_000,
    });

    expect(hit).toBeNull();
    expect(calls).toBe(0);
  });

  test("service muet : rend la main à l'échéance et ne cache pas l'abandon", async () => {
    silentFetch();
    const t = convexTest(schema, modules);
    const started = Date.now();

    const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
      word: "zzqxmute",
      deadline: Date.now() + 1_200,
    });
    const elapsed = Date.now() - started;

    // Le connecteur distingue désormais une panne (`failed`) d'une absence
    // de définition (`null`), pour ne pas cacher une erreur 24 h.
    expect(hit?.failed).toBe(true);
    expect(calls).toBe(1);
    // 1,2 s de budget : la main doit revenir bien avant les 8 s du plafond.
    expect(elapsed).toBeLessThan(3_000);

    const cached = await t.query(internal.lyricsCache.cacheGetLyrics, {
      cacheKey: "ud:v2:zzqxmute",
    });
    expect(cached).toBeNull();
  });

  test("service disponible : définition renvoyée et mise en cache", async () => {
    jsonFetch({
      list: [
        {
          definition: "a test word",
          example: "this is a test sentence",
          thumbs_up: 0,
          thumbs_down: 0,
        },
      ],
    });
    const t = convexTest(schema, modules);

    const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
      word: "zzqxvivant",
      deadline: Date.now() + 3_000,
    });

    expect(hit?.definition).toBe("a test word");
    const cached = await t.query(internal.lyricsCache.cacheGetLyrics, {
      cacheKey: "ud:v2:zzqxvivant",
    });
    expect(cached).toBeTruthy();
  });
});

describe("lookupDynamic — la cascade entière reste dans le budget", () => {
  test("UD muet : origin « timeout » rendu dans le budget", async () => {
    silentFetch();
    const t = convexTest(schema, modules);
    const started = Date.now();

    const res = await t.action(api.dynamicDict.lookupDynamic, {
      text: "zzqxcascade",
      targetLang: "fr",
      budgetMs: 1_500,
    });
    const elapsed = Date.now() - started;

    expect(res.origin).toBe("timeout");
    expect(res.content).toBe("");
    // 1,5 s de budget : UD (8 s sans échéance) ne peut plus dépasser.
    expect(elapsed).toBeLessThan(4_000);
  });
});
