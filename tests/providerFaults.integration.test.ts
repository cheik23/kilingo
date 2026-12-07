/**
 * PANNES DE FOURNISSEURS — vraies requêtes HTTP, vrai serveur local.
 *
 * Les tests Atlas précédents simulaient `fetch`. Ici, les VRAIES actions
 * Convex (`searchUrban`, `translateRemote`, `lookupDynamic`) sont exécutées
 * par convex-test et parlent à un serveur HTTP local (`node:http`, port
 * aléatoire) qui produit réellement : 500, 429, latence au-delà de
 * l'échéance, connexion refusée, connexion coupée en plein corps, JSON
 * invalide, service muet et réponse après expiration.
 *
 * Aucun service public n'est contacté : les URL sont surchargées par
 * `URBAN_DICTIONARY_URL`, `TRANSLATE_LOCAL_URL`, `MYMEMORY_URL` et
 * `GROQ_CHAT_URL` (valeurs par défaut inchangées en production).
 *
 * Ce que ces tests prouvent : retour dans le budget, bascule vers le
 * fournisseur suivant, échec honnête (jamais de définition inventée),
 * absence de cache négatif sur erreur/expiration, absence de résultat
 * ancien, et abandon réellement observé côté serveur (socket fermée).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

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

type Stats = {
  requests: number;
  /** Réponses dont le client a coupé la connexion avant la fin. */
  aborted: number;
  completed: number;
  paths: string[];
};

type FaultServer = {
  origin: string;
  stats: Stats;
  close: () => Promise<void>;
};

type Handler = (req: IncomingMessage, res: ServerResponse, stats: Stats) => void;

const ENV_KEYS = [
  "URBAN_DICTIONARY_URL",
  "TRANSLATE_LOCAL_URL",
  "MYMEMORY_URL",
  "GROQ_CHAT_URL",
  "GROQ_API_KEY",
] as const;

let savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

async function startServer(handler: Handler): Promise<FaultServer> {
  const stats: Stats = { requests: 0, aborted: 0, completed: 0, paths: [] };
  const server: Server = createServer((req, res) => {
    stats.requests += 1;
    stats.paths.push(req.url ?? "");
    let finished = false;
    res.on("finish", () => {
      finished = true;
      stats.completed += 1;
    });
    // `close` sans `finish` = le client a abandonné : c'est la preuve que
    // l'échéance interrompt réellement la requête.
    res.on("close", () => {
      if (!finished) stats.aborted += 1;
    });
    try {
      handler(req, res, stats);
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  return {
    origin: `http://127.0.0.1:${port}`,
    stats,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** Un port réellement fermé : la connexion est refusée par l'OS. */
async function deadOrigin(): Promise<string> {
  const handle = await startServer((_req, res) => res.end());
  await handle.close();
  return handle.origin;
}

async function waitFor(condition: () => boolean, ms = 2_000): Promise<void> {
  const started = Date.now();
  while (!condition()) {
    if (Date.now() - started > ms) throw new Error("condition non atteinte dans le délai");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

function jsonBody(res: ServerResponse, body: unknown): void {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function urbanPayload(definition: string) {
  return {
    list: [
      {
        definition,
        example: "a real example sentence",
        thumbs_up: 0,
        thumbs_down: 0,
      },
    ],
  };
}

describe("searchUrban — vrai serveur HTTP en panne", () => {
  test("500 : échec honnête, rien n'est caché, le réessai refait une requête", async () => {
    let mode: "500" | "ok" = "500";
    const server = await startServer((_req, res) => {
      if (mode === "500") {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("boom");
        return;
      }
      jsonBody(res, urbanPayload("definition revenue après la panne"));
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    const t = convexTest(schema, modules);

    try {
      const first = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfault500",
        deadline: Date.now() + 3_000,
      });
      expect(first?.failed).toBe(true);
      expect(
        await t.query(internal.lyricsCache.cacheGetLyrics, {
          cacheKey: "ud:v2:zzqxfault500",
        }),
      ).toBeNull();

      mode = "ok";
      const retry = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfault500",
        deadline: Date.now() + 3_000,
      });
      expect(retry?.definition).toBe("definition revenue après la panne");
      expect(server.stats.requests).toBe(2);
    } finally {
      await server.close();
    }
  });

  test("429 : échec honnête et aucune mise en cache", async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(429, { "Content-Type": "text/plain" });
      res.end("trop de requêtes");
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    const t = convexTest(schema, modules);

    try {
      const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfault429",
        deadline: Date.now() + 2_000,
      });
      expect(hit?.failed).toBe(true);
      expect(
        await t.query(internal.lyricsCache.cacheGetLyrics, {
          cacheKey: "ud:v2:zzqxfault429",
        }),
      ).toBeNull();
      expect(server.stats.requests).toBe(1);
    } finally {
      await server.close();
    }
  });

  test("JSON invalide : échec propre, jamais d'exception", async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end("{ceci n'est pas du json");
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    const t = convexTest(schema, modules);

    try {
      const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfaultjson",
        deadline: Date.now() + 2_000,
      });
      expect(hit?.failed).toBe(true);
    } finally {
      await server.close();
    }
  });

  test("connexion coupée en plein corps : échec propre", async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json", "Content-Length": "500" });
      res.write('{"list":[{"definition":"');
      setTimeout(() => res.destroy(), 20);
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    const t = convexTest(schema, modules);

    try {
      const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfaultcoupure",
        deadline: Date.now() + 2_000,
      });
      expect(hit?.failed).toBe(true);
    } finally {
      await server.close();
    }
  });

  test("latence au-delà de l'échéance : abandon observé côté serveur, rien n'est caché", async () => {
    const server = await startServer((_req, res) => {
      const timer = setTimeout(() => {
        if (!res.destroyed) jsonBody(res, urbanPayload("trop tard"));
      }, 3_000);
      res.on("close", () => clearTimeout(timer));
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    const t = convexTest(schema, modules);
    const started = Date.now();

    try {
      const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfaultlent",
        deadline: Date.now() + 1_200,
      });
      const elapsed = Date.now() - started;

      expect(hit?.failed).toBe(true);
      expect(elapsed).toBeLessThan(3_000);
      await waitFor(() => server.stats.aborted >= 1);
      expect(
        await t.query(internal.lyricsCache.cacheGetLyrics, {
          cacheKey: "ud:v2:zzqxfaultlent",
        }),
      ).toBeNull();
    } finally {
      await server.close();
    }
  });

  test("service muet : la main revient dans le budget et la requête est interrompue", async () => {
    const server = await startServer(() => {
      /* ne répond jamais */
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    const t = convexTest(schema, modules);
    const started = Date.now();

    try {
      const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfaultmuet",
        deadline: Date.now() + 1_200,
      });
      const elapsed = Date.now() - started;

      expect(hit?.failed).toBe(true);
      expect(elapsed).toBeLessThan(3_000);
      await waitFor(() => server.stats.aborted >= 1);
    } finally {
      await server.close();
    }
  });

  test("connexion refusée : échec immédiat, sans attendre le timeout", async () => {
    process.env.URBAN_DICTIONARY_URL = await deadOrigin();
    const t = convexTest(schema, modules);
    const started = Date.now();

    const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
      word: "zzqxfaultrefus",
      deadline: Date.now() + 3_000,
    });

    expect(hit?.failed).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("réponse après expiration : ignorée, non cachée, le réessai redemande", async () => {
    const server = await startServer((_req, res) => {
      setTimeout(() => {
        if (!res.destroyed) jsonBody(res, urbanPayload("réponse tardive"));
      }, 1_500);
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    const t = convexTest(schema, modules);

    try {
      const hit = await t.action(api.connectors.urbanDictionary.searchUrban, {
        word: "zzqxfaulttardif",
        deadline: Date.now() + 900,
      });
      expect(hit?.failed).toBe(true);
      // Laisse la réponse tardive arriver : elle ne doit ni planter ni être
      // écrite dans le cache.
      await new Promise((resolve) => setTimeout(resolve, 900));
      expect(
        await t.query(internal.lyricsCache.cacheGetLyrics, {
          cacheKey: "ud:v2:zzqxfaulttardif",
        }),
      ).toBeNull();
      expect(server.stats.requests).toBe(1);
    } finally {
      await server.close();
    }
  });
});

describe("translateRemote — bascule réelle entre fournisseurs", () => {
  test("500 du moteur local : bascule vers MyMemory", async () => {
    const server = await startServer((req, res) => {
      if ((req.url ?? "").startsWith("/local/translate")) {
        res.writeHead(500);
        res.end("local en panne");
        return;
      }
      jsonBody(res, { responseData: { translatedText: "traduit par mymemory" } });
    });
    process.env.TRANSLATE_LOCAL_URL = `${server.origin}/local`;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const res = await t.action(internal.ovStudioEngine.translateRemote, {
        texts: ["bonjour"],
        target: "en",
        preferLocal: true,
        deadline: Date.now() + 4_000,
      });
      expect(res.ok).toBe(true);
      expect(res.engine).toBe("mymemory");
      expect(res.translations).toEqual(["traduit par mymemory"]);
      expect(server.stats.paths.some((p) => p.startsWith("/local/translate"))).toBe(true);
      expect(server.stats.paths.some((p) => p.startsWith("/mymemory"))).toBe(true);
    } finally {
      await server.close();
    }
  });

  test("429 du moteur local : bascule vers MyMemory", async () => {
    const server = await startServer((req, res) => {
      if ((req.url ?? "").startsWith("/local/translate")) {
        res.writeHead(429);
        res.end();
        return;
      }
      jsonBody(res, { responseData: { translatedText: "traduit malgré 429" } });
    });
    process.env.TRANSLATE_LOCAL_URL = `${server.origin}/local`;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const res = await t.action(internal.ovStudioEngine.translateRemote, {
        texts: ["bonjour"],
        target: "en",
        preferLocal: true,
        deadline: Date.now() + 4_000,
      });
      expect(res.ok).toBe(true);
      expect(res.engine).toBe("mymemory");
    } finally {
      await server.close();
    }
  });

  test("JSON invalide du moteur local : bascule vers MyMemory", async () => {
    const server = await startServer((req, res) => {
      if ((req.url ?? "").startsWith("/local/translate")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end("pas du json");
        return;
      }
      jsonBody(res, { responseData: { translatedText: "repli après json" } });
    });
    process.env.TRANSLATE_LOCAL_URL = `${server.origin}/local`;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const res = await t.action(internal.ovStudioEngine.translateRemote, {
        texts: ["bonjour"],
        target: "en",
        preferLocal: true,
        deadline: Date.now() + 4_000,
      });
      expect(res.ok).toBe(true);
      expect(res.translations).toEqual(["repli après json"]);
    } finally {
      await server.close();
    }
  });

  test("moteur local refusé (port fermé) : bascule vers MyMemory", async () => {
    const server = await startServer((_req, res) => {
      jsonBody(res, { responseData: { translatedText: "repli port fermé" } });
    });
    process.env.TRANSLATE_LOCAL_URL = await deadOrigin();
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const res = await t.action(internal.ovStudioEngine.translateRemote, {
        texts: ["bonjour"],
        target: "en",
        preferLocal: true,
        deadline: Date.now() + 4_000,
      });
      expect(res.ok).toBe(true);
      expect(res.translations).toEqual(["repli port fermé"]);
    } finally {
      await server.close();
    }
  });

  test("tous les fournisseurs en 500 : échec honnête, textes d'origine rendus", async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(500);
      res.end("panne");
    });
    process.env.TRANSLATE_LOCAL_URL = `${server.origin}/local`;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const res = await t.action(internal.ovStudioEngine.translateRemote, {
        texts: ["bonjour"],
        target: "en",
        preferLocal: true,
        deadline: Date.now() + 4_000,
      });
      expect(res.ok).toBe(false);
      expect(res.translations).toEqual(["bonjour"]);
      expect(res.reason).toBeTruthy();
    } finally {
      await server.close();
    }
  });

  test("moteur local muet : abandon dans le budget, aucun appel résiduel", async () => {
    const server = await startServer(() => {
      /* ne répond jamais */
    });
    process.env.TRANSLATE_LOCAL_URL = `${server.origin}/local`;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);
    const started = Date.now();

    try {
      const res = await t.action(internal.ovStudioEngine.translateRemote, {
        texts: ["bonjour"],
        target: "en",
        preferLocal: true,
        deadline: Date.now() + 1_500,
      });
      expect(Date.now() - started).toBeLessThan(3_000);
      expect(res.ok).toBe(false);
      expect(res.translations).toEqual(["bonjour"]);
      await waitFor(() => server.stats.aborted >= 1);
    } finally {
      await server.close();
    }
  });
});

describe("lookupDynamic — panne réelle et absence de cache négatif", () => {
  test("UD 500 puis MyMemory 500 : « none » honnête, non caché, réessai réel", async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(500);
      res.end("panne");
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const first = await t.action(api.dynamicDict.lookupDynamic, {
        text: "zzqxdynpanne",
        targetLang: "fr",
        budgetMs: 3_000,
      });
      expect(first.origin).toBe("none");
      expect(first.content).toBe("");

      // Rien n'a été mémorisé : une seconde recherche doit refaire de vraies
      // requêtes (UD + MyMemory), pas servir la panne depuis le cache.
      const before = server.stats.requests;
      expect(before).toBeGreaterThanOrEqual(2);
      const second = await t.action(api.dynamicDict.lookupDynamic, {
        text: "zzqxdynpanne",
        targetLang: "fr",
        budgetMs: 3_000,
      });
      expect(second.origin).toBe("none");
      expect(server.stats.requests).toBeGreaterThan(before);
    } finally {
      await server.close();
    }
  });

  test("UD muet : « timeout » dans le budget, rien en cache, requête interrompue", async () => {
    const server = await startServer(() => {
      /* ne répond jamais */
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);
    const started = Date.now();

    try {
      const res = await t.action(api.dynamicDict.lookupDynamic, {
        text: "zzqxdynmuet",
        targetLang: "fr",
        budgetMs: 1_500,
      });
      expect(res.origin).toBe("timeout");
      expect(Date.now() - started).toBeLessThan(4_000);
      await waitFor(() => server.stats.aborted >= 1);
      expect(
        await t.query(internal.lyricsCache.cacheGetLyrics, {
          cacheKey: "dyndict:v4:zzqxdynmuet|fr",
        }),
      ).toBeNull();
    } finally {
      await server.close();
    }
  });

  test("UD disponible : définition réelle renvoyée, jamais cachée (contenu vivant)", async () => {
    const server = await startServer((_req, res) => {
      jsonBody(res, urbanPayload("definition urbaine réelle"));
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const res = await t.action(api.dynamicDict.lookupDynamic, {
        text: "zzqxdynurban",
        targetLang: "en",
        budgetMs: 3_000,
      });
      expect(res.origin).toBe("urban");
      expect(res.content).toBe("definition urbaine réelle");
      expect(
        await t.query(internal.lyricsCache.cacheGetLyrics, {
          cacheKey: "dyndict:v4:zzqxdynurban|en",
        }),
      ).toBeNull();
    } finally {
      await server.close();
    }
  });

  test("traduction réussie : résultat rendu et mis en cache", async () => {
    const server = await startServer((_req, res) => {
      jsonBody(res, { responseData: { translatedText: "hello everyone" } });
    });
    process.env.URBAN_DICTIONARY_URL = server.origin;
    process.env.MYMEMORY_URL = `${server.origin}/mymemory`;
    const t = convexTest(schema, modules);

    try {
      const first = await t.action(api.dynamicDict.lookupDynamic, {
        text: "bonjour tout le monde",
        targetLang: "en",
        budgetMs: 3_000,
      });
      expect(first.origin).toBe("translated");
      expect(first.content).toBe("hello everyone");

      const before = server.stats.requests;
      const second = await t.action(api.dynamicDict.lookupDynamic, {
        text: "bonjour tout le monde",
        targetLang: "en",
        budgetMs: 3_000,
      });
      expect(second.content).toBe("hello everyone");
      expect(server.stats.requests).toBe(before);
    } finally {
      await server.close();
    }
  });
});
