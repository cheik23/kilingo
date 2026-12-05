/* Garde-fous des scripts de maintenance destructifs.

   `dedup-daily-challenges.mjs` supprime des lignes : il ne doit plus avoir de
   cible Production par défaut, et une cible Production doit exiger un double
   opt-in explicite. Les cas testés sortent AVANT toute requête réseau. */

import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const SCRIPT = resolve(ROOT, "scripts/dedup-daily-challenges.mjs");

type Run = { status: number; output: string };

function run(overrides: Record<string, string> = {}, args: string[] = []): Run {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string") env[key] = value;
  }
  delete env.CONVEX_SITE_URL;
  delete env.CONVEX_DEPLOY_KEY;
  delete env.ALLOW_PRODUCTION_WRITES;
  Object.assign(env, overrides);

  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    encoding: "utf8",
    env,
  });
  return {
    status: result.status ?? -1,
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`,
  };
}

describe("dedup-daily-challenges", () => {
  test("est du JavaScript valide", () => {
    // `bun --check` n'existe pas : la validation de syntaxe passe par Node,
    // présent sur les runners GitHub comme en local.
    const check = spawnSync(process.env.NODE_BINARY ?? "node", ["--check", SCRIPT], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(check.status).toBe(0);
  });

  test("refuse de viser une cible implicite", () => {
    const result = run();
    expect(result.status).toBe(2);
    expect(result.output).toMatch(/CONVEX_SITE_URL/);
  });

  test("refuse la Production sans double opt-in", () => {
    const result = run({
      CONVEX_SITE_URL: "https://formal-vulture-518.convex.cloud",
      CONVEX_DEPLOY_KEY: "fake-key-for-guard-test",
    });
    expect(result.status).toBe(2);
    expect(result.output).toMatch(/Production refusée/);
  });

  test("refuse aussi l'ancien backend Preview et exige --prod", () => {
    const result = run(
      {
        CONVEX_SITE_URL: "https://shocking-squid-243.convex.cloud",
        CONVEX_DEPLOY_KEY: "fake-key-for-guard-test",
        ALLOW_PRODUCTION_WRITES: "1",
      },
    );
    expect(result.status).toBe(2);
    expect(result.output).toMatch(/Production refusée/);
  });

  test("avec le double opt-in, s'arrête faute de clé avant toute requête", () => {
    const result = run(
      {
        CONVEX_SITE_URL: "https://formal-vulture-518.convex.cloud",
        ALLOW_PRODUCTION_WRITES: "1",
      },
      ["--prod"],
    );
    expect(result.status).toBe(2);
    expect(result.output).toMatch(/CONVEX_DEPLOY_KEY/);
    expect(result.output).not.toMatch(/HTTP \d/);
  });
});
