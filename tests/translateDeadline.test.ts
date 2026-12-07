/**
 * TRADUCTION DISTANTE — l'échéance de l'appelant est réellement respectée.
 *
 * `translateRemote` (cascade Groq → LibreTranslate local → MyMemory) est
 * utilisé par l'Atlas via `dynamicDict`. Sans échéance, le dernier étage
 * Groq pouvait attendre 60 s (`AbortSignal.timeout(60_000)`) : c'est la
 * cause mesurée du fallback à 60,7 s. Ces tests exécutent la VRAIE action
 * (convex-test, base en mémoire, `fetch` simulé) :
 *
 *  1. échéance déjà dépassée → retour immédiat `engine: "budget"` ;
 *  2. service muet → retour dans le budget, `ok: false`, aucune exception ;
 *  3. service qui répond → traduction réelle (garde-fou de non-régression).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";

import { internal } from "../src/convex/_generated/api";
import schema from "../src/convex/schema";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "ovStudioEngine.ts": () => import("../src/convex/ovStudioEngine"),
};

const realFetch = globalThis.fetch;

function hangingFetch(): void {
  // Respecte l'abandon : sans cela, le test ne prouverait rien du timeout.
  globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      const fallback = setTimeout(
        () => reject(new DOMException("aborted", "AbortError")),
        10_000,
      );
      init?.signal?.addEventListener("abort", () => {
        clearTimeout(fallback);
        reject(new DOMException("aborted", "AbortError"));
      });
    })) as unknown as typeof fetch;
}

beforeEach(() => {
  // Aucun moteur configuré : la cascade tombe sur MyMemory (fetch simulé).
  delete process.env.GROQ_API_KEY;
  delete process.env.TRANSLATE_LOCAL_URL;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("translateRemote — budget d'échéance", () => {
  test("échéance dépassée : retour immédiat, rien n'est tenté", async () => {
    const t = convexTest(schema, modules);
    const res = await t.action(internal.ovStudioEngine.translateRemote, {
      texts: ["zzqxwv"],
      target: "fr",
      preferLocal: false,
      deadline: Date.now() - 1_000,
    });

    expect(res.ok).toBe(false);
    expect(res.engine).toBe("budget");
    expect(res.translations).toEqual(["zzqxwv"]);
  });

  test("service muet : la main est rendue dans le budget, sans exception", async () => {
    hangingFetch();
    const t = convexTest(schema, modules);
    const started = Date.now();
    const res = await t.action(internal.ovStudioEngine.translateRemote, {
      texts: ["zzqxwv"],
      target: "fr",
      preferLocal: false,
      // 1,5 s : au-dessus de la porte d'entrée (500 ms), donc une requête
      // part réellement et c'est l'abandon au budget qui rend la main.
      deadline: Date.now() + 1_500,
    });
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(3_000);
    expect(res.ok).toBe(false);
    expect(res.reason).toBeTruthy();
    expect(res.translations).toEqual(["zzqxwv"]);
  });

  test("service disponible : la traduction réelle est renvoyée", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ responseData: { translatedText: "mot inconnu" } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )) as unknown as typeof fetch;

    const t = convexTest(schema, modules);
    const res = await t.action(internal.ovStudioEngine.translateRemote, {
      texts: ["unknownword"],
      target: "fr",
      preferLocal: false,
      deadline: Date.now() + 3_000,
    });

    expect(res.ok).toBe(true);
    expect(res.translations).toEqual(["mot inconnu"]);
    expect(res.engine).toBe("mymemory");
  });
});
