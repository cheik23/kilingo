/**
 * ATLAS — budget de réponse de la cascade du dictionnaire (client).
 *
 * Constat de recette : sur un terme inconnu, le fallback honnête a demandé
 * jusqu'à 60,7 s en cache froid. Cause : des délais PAR REQUÊTE (6 s) mais
 * aucun budget global, et un dernier étage Groq à 60 s côté serveur.
 *
 * Ces tests EXÉCUTENT la vraie fonction `resolveWord` avec un `fetch` simulé :
 *  1. cache froid  → une seule requête, résultat mémorisé ;
 *  2. cache chaud  → aucune requête réseau ;
 *  3. erreur réseau → null, jamais d'exception ;
 *  4. service indisponible (503) → null, jamais d'exception ;
 *  5. budget épuisé → la cascade s'arrête dans le budget et l'échec n'est
 *     PAS mémorisé 24 h (un ralentissement ne condamne pas le mot).
 *
 * Aucun réseau réel, aucune Preview : ce sont des tests unitaires, pas une
 * validation hébergée.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  ATLAS_DYNAMIC_BUDGET_MS,
  ATLAS_SEARCH_BUDGET_MS,
  WORD_LOOKUP_BUDGET_MS,
  boundedTimeout,
  deadlineFrom,
  isExhausted,
  remainingMs,
} from "../src/lib/atlasBudget";
import { resolveWord } from "../src/lib/dictionary";

/* ── localStorage minimal (Bun n'en fournit pas) ───────────────────── */

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, String(value)),
  } as Storage;
}

const realFetch = globalThis.fetch;
let calls: string[] = [];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** `fetch` simulé : enregistre l'URL et répond par le handler fourni. */
function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  calls = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push(url);
    return Promise.resolve(handler(url, init));
  }) as typeof fetch;
}

/** `fetch` qui ne répond jamais mais respecte l'AbortSignal (budget). */
function hangingFetch() {
  calls = [];
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push(url);
    return new Promise<Response>((_, reject) => {
      const signal = init?.signal;
      if (!signal) return;
      if (signal.aborted) {
        reject(new DOMException("aborted", "AbortError"));
        return;
      }
      signal.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      );
    });
  }) as typeof fetch;
}

beforeEach(() => {
  (globalThis as { localStorage?: Storage }).localStorage = memoryStorage();
  // URL WebSocket comme en production : `convexHttpUrl()` la convertit en
  // https (une URL déjà https est refusée par ce helper).
  process.env.VITE_CONVEX_URL = "wss://atlas-budget.test.convex.cloud";
});

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.VITE_CONVEX_URL;
});

/* ── Budgets ────────────────────────────────────────────────────────── */

describe("budgets Atlas — une seule source de vérité", () => {
  test("l'échéance absolue prime sur le budget relatif", () => {
    expect(deadlineFrom({ deadline: 5_000, budgetMs: 9_000 }, 1_000, 100)).toBe(5_000);
    expect(deadlineFrom({ budgetMs: 750 }, 1_000, 100)).toBe(850);
    expect(deadlineFrom(undefined, 1_000, 100)).toBe(1_100);
  });

  test("le délai d'une requête ne dépasse jamais le temps restant", () => {
    const deadline = 10_000;
    expect(boundedTimeout(deadline, 6_000, 700, 1_000)).toBe(6_000);
    expect(boundedTimeout(deadline, 6_000, 700, 9_000)).toBe(1_000);
    // Moins que le plancher utile ⇒ l'appel ne doit pas être lancé.
    expect(boundedTimeout(deadline, 6_000, 700, 9_500)).toBeNull();
  });

  test("remainingMs est borné à zéro et isExhausted suit le plancher", () => {
    expect(remainingMs(1_000, 1_500)).toBe(0);
    expect(remainingMs(1_000, 400)).toBe(600);
    expect(isExhausted(1_000, 700, 400)).toBe(true);
    expect(isExhausted(1_000, 700, 100)).toBe(false);
  });

  test("les budgets restent dans un ordre cohérent (UX bornée)", () => {
    expect(WORD_LOOKUP_BUDGET_MS).toBeLessThan(ATLAS_DYNAMIC_BUDGET_MS);
    expect(ATLAS_DYNAMIC_BUDGET_MS).toBeLessThan(ATLAS_SEARCH_BUDGET_MS);
    expect(ATLAS_SEARCH_BUDGET_MS).toBeLessThanOrEqual(15_000);
  });
});

/* ── Cache froid / chaud ────────────────────────────────────────────── */

describe("resolveWord — cache froid puis chaud", () => {
  test("cache froid : la base locale répond, une seule requête, résultat mémorisé", async () => {
    mockFetch(() =>
      jsonResponse({
        status: "success",
        value: [{ expression: "bonjour", meaning: "salutation du jour", context: "Bonjour !" }],
      }),
    );

    const entry = await resolveWord("bonjour-test-froid", "fr");
    expect(entry?.meaning).toBe("salutation du jour");
    expect(calls.length).toBe(1);
    expect(calls[0]).toContain("/api/query");
  });

  test("cache chaud : la deuxième résolution ne fait AUCUNE requête", async () => {
    mockFetch(() =>
      jsonResponse({
        status: "success",
        value: [{ expression: "bonjour", meaning: "salutation du jour" }],
      }),
    );

    await resolveWord("bonjour-test-chaud", "fr");
    const before = calls.length;
    const again = await resolveWord("bonjour-test-chaud", "fr");
    expect(again?.meaning).toBe("salutation du jour");
    expect(calls.length).toBe(before);
  });
});

/* ── Erreurs réseau / service indisponible ──────────────────────────── */

describe("resolveWord — les pannes ne cassent rien", () => {
  test("erreur réseau : null, jamais d'exception", async () => {
    mockFetch(() => Promise.reject(new TypeError("network down")));
    await expect(resolveWord("panne-reseau-test", "en")).resolves.toBeNull();
    // Base locale + source supplémentaire ont bien été tentées.
    expect(calls.length).toBe(2);
  });

  test("service indisponible (503) : null, jamais d'exception", async () => {
    mockFetch(() => new Response("indisponible", { status: 503 }));
    await expect(resolveWord("service-503-test", "en")).resolves.toBeNull();
    expect(calls.length).toBe(2);
  });

  test("un échec réel est mémorisé (cache négatif) : pas de nouvelle requête", async () => {
    mockFetch(() => new Response("indisponible", { status: 503 }));
    await resolveWord("negatif-24h-test", "en");
    const before = calls.length;
    await resolveWord("negatif-24h-test", "en");
    expect(calls.length).toBe(before);
  });
});

/* ── Budget global ──────────────────────────────────────────────────── */

describe("resolveWord — budget global respecté", () => {
  test("un service muet rend la main dans le budget, sans mémoriser l'échec", async () => {
    hangingFetch();
    const started = Date.now();
    // 900 ms : au-dessus du plancher utile (700 ms), donc une requête part
    // réellement et c'est bien l'abandon au budget qui rend la main.
    const entry = await resolveWord("muet-budget-test", "en", { budgetMs: 900 });
    const elapsed = Date.now() - started;

    expect(entry).toBeNull();
    // Budget 900 ms + marge : la preuve porte sur l'arrêt au budget, pas sur
    // un simple « ça finit un jour ».
    expect(elapsed).toBeLessThan(1_800);

    // Le budget a coupé : l'absence de réponse NE DOIT PAS être mémorisée.
    mockFetch(() =>
      jsonResponse({
        status: "success",
        value: [{ expression: "muet", meaning: "réponse arrivée après le budget" }],
      }),
    );
    const retry = await resolveWord("muet-budget-test", "en");
    expect(retry?.meaning).toBe("réponse arrivée après le budget");
    expect(calls.length).toBe(1);
  });

  test("une échéance déjà dépassée ne lance aucune requête", async () => {
    mockFetch(() => jsonResponse({ status: "success", value: [] }));
    const entry = await resolveWord("echeance-passee-test", "en", {
      deadline: Date.now() - 1_000,
    });
    expect(entry).toBeNull();
    expect(calls.length).toBe(0);
  });
});
