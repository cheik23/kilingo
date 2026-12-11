/* P037.2 — POINT DE SORTIE RÉSEAU ET FORME DU FOURNISSEUR.
 *
 * Le fournisseur `email-otp` n'est plus un fournisseur `Email` de Convex
 * Auth : c'est un `ConvexCredentials` qui n'écrit AUCUNE identité avant la
 * vérification du code. Le seul point de sortie e-mail reste
 * `sendOtpEmail`, testé ici avec un faux `axios.post`.
 *
 * Aucun e-mail réel, aucune clé réelle : `FREEBUFF_EMAIL_OTP_API_KEY` est
 * une valeur de test posée dans ce processus seulement.
 */
import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import axios from "axios";

import {
  EMAIL_OTP_PROVIDER_ID,
  emailOtp,
} from "../src/convex/auth/emailOtp";
import { sendOtpEmail } from "../src/convex/auth/sendOtpEmail";

const FAKE_KEY = "test_key_not_a_real_secret";
const ENDPOINT = "https://auth.freebuff.app/send_otp";

type PostCall = {
  url: string;
  body: Record<string, unknown>;
  config: { headers: Record<string, string>; timeout?: number };
};

type Spy = {
  mockImplementation: (fn: unknown) => void;
  mockRestore: () => void;
};

let calls: PostCall[] = [];
let postSpy: Spy;

beforeEach(() => {
  calls = [];
  process.env.FREEBUFF_EMAIL_OTP_API_KEY = FAKE_KEY;
  delete process.env.VLY_APP_NAME;
  postSpy = spyOn(axios, "post") as unknown as Spy;
  postSpy.mockImplementation(((
    url: string,
    body: Record<string, unknown>,
    config: { headers: Record<string, string> },
  ) => {
    calls.push({ url, body, config });
    return Promise.resolve({ data: { ok: true } });
  }) as never);
});

afterEach(() => {
  postSpy.mockRestore();
  delete process.env.FREEBUFF_EMAIL_OTP_API_KEY;
  delete process.env.VLY_APP_NAME;
});

describe("fournisseur email-otp : plus de fournisseur Email", () => {
  it("est un ConvexCredentials configuré sous email-otp, sans envoi avant preuve", () => {
    const provider = emailOtp as unknown as {
      // `ConvexCredentials` renvoie une enveloppe générique. `convexAuth`
      // fusionne ensuite `options` dans cette enveloppe, en la mutant :
      // `id` vaut « credentials » avant l'import de `auth.ts`, puis
      // « email-otp ». Seul `options.id` (option documentée
      // `ConvexCredentialsUserConfig.id`) est stable, quel que soit l'ordre
      // de chargement des modules. C'est lui que `convexAuth` enregistre.
      type: string;
      options: { id?: string };
      sendVerificationRequest?: unknown;
    };
    expect(provider.type).toBe("credentials");
    expect(provider.options.id).toBe(EMAIL_OTP_PROVIDER_ID);
    // Le contrat public réel reste `signIn("email-otp", ...)`, exercé de
    // bout en bout dans tests/emailLogin.test.ts et
    // tests/guestEmailLink.test.ts (aucun appel à « credentials »).
    // L'ancien fournisseur Email exposait cette méthode et créait
    // `authAccounts` dans `createVerificationCode`. Elle ne doit plus
    // exister : aucun chemin ne peut réserver l'adresse à la demande.
    expect(provider.sendVerificationRequest).toBeUndefined();
  });
});

describe("sendOtpEmail", () => {
  it("posts the exact provider contract with the key from the environment", async () => {
    await sendOtpEmail({ email: "test@example.com", token: "123456" });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(ENDPOINT);
    expect(calls[0].body).toEqual({
      to: "test@example.com",
      otp: "123456",
      appName: "a freebuff.com application",
    });
    expect(calls[0].config.headers["x-api-key"]).toBe(FAKE_KEY);
    // Un appel borné : sans timeout, une panne fournisseur bloque l'action.
    expect(calls[0].config.timeout).toBe(10_000);
  });

  it("uses VLY_APP_NAME when provided", async () => {
    process.env.VLY_APP_NAME = "Kilingo";
    await sendOtpEmail({ email: "test@example.com", token: "654321" });
    expect(calls[0].body.appName).toBe("Kilingo");
  });

  it("fails explicitly when FREEBUFF_EMAIL_OTP_API_KEY is missing, without calling the provider", async () => {
    delete process.env.FREEBUFF_EMAIL_OTP_API_KEY;

    const error = await sendOtpEmail({
      email: "test@example.com",
      token: "111111",
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("FREEBUFF_EMAIL_OTP_API_KEY");
    expect(calls).toHaveLength(0);
  });

  it("throws on an HTTP error without leaking the key or the OTP", async () => {
    postSpy.mockImplementation((() => {
      throw {
        isAxiosError: true,
        message: "Request failed with status code 401",
        config: { headers: { "x-api-key": FAKE_KEY } },
        response: { status: 401 },
      };
    }) as never);

    const error = await sendOtpEmail({
      email: "test@example.com",
      token: "222222",
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/HTTP 401/);
    expect((error as Error).message).not.toContain(FAKE_KEY);
    expect((error as Error).message).not.toContain("222222");
  });

  it("throws on a timeout / network error", async () => {
    postSpy.mockImplementation((() => {
      throw {
        isAxiosError: true,
        code: "ECONNABORTED",
        message: "timeout of 0ms exceeded",
      };
    }) as never);

    const error = await sendOtpEmail({
      email: "test@example.com",
      token: "333333",
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/network error/);
    expect((error as Error).message).not.toContain(FAKE_KEY);
    expect((error as Error).message).not.toContain("333333");
  });

  it("never logs the API key or the OTP", async () => {
    const methods = ["log", "info", "warn", "error", "debug"] as const;
    const spies = methods.map((m) =>
      spyOn(console, m).mockImplementation(() => {}),
    );

    try {
      await sendOtpEmail({ email: "test@example.com", token: "444444" });
      postSpy.mockImplementation((() => {
        throw { isAxiosError: true, response: { status: 500 } };
      }) as never);
      await sendOtpEmail({ email: "test@example.com", token: "555555" }).catch(
        () => {},
      );
    } finally {
      const logged = spies
        .flatMap((s) => s.mock.calls.flat())
        .map((v) => String(v));
      spies.forEach((s) => s.mockRestore());

      expect(logged.some((line) => line.includes(FAKE_KEY))).toBe(false);
      expect(logged.some((line) => line.includes("444444"))).toBe(false);
      expect(logged.some((line) => line.includes("555555"))).toBe(false);
    }
  });
});
