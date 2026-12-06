import { describe, expect, test } from "bun:test";

import {
  RequestTimeoutError,
  withTimeout,
} from "../src/lib/requestTimeout";

describe("withTimeout — borne des appels d'authentification", () => {
  test("laisse passer une réponse dans les délais", async () => {
    await expect(withTimeout(Promise.resolve("ok"), 50)).resolves.toBe("ok");
  });

  test("rejette avec TimeoutError quand la promesse ne répond jamais", async () => {
    const hanging = new Promise<string>(() => undefined);
    const error = await withTimeout(hanging, 20).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(RequestTimeoutError);
    expect((error as Error).name).toBe("TimeoutError");
  });

  test("propage l'erreur d'origine sans la remplacer", async () => {
    const failure = Promise.reject(new Error("refus serveur"));
    const error = await withTimeout(failure, 1000).catch((err: unknown) => err);
    expect((error as Error).message).toBe("refus serveur");
  });
});
