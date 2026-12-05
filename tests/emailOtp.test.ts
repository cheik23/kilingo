import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import axios from "axios";
import { emailOtp } from "../src/convex/auth/emailOtp";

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

type SendVerificationRequest = (params: {
  identifier: string;
  token: string;
}) => Promise<void>;

let calls: PostCall[] = [];
let postSpy: Spy;

function send(params: { identifier: string; token: string }) {
  const provider = emailOtp as unknown as {
    sendVerificationRequest: SendVerificationRequest;
  };
  return provider.sendVerificationRequest(params);
}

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

describe("emailOtp.sendVerificationRequest", () => {
  it("posts the exact provider contract with the key from the environment", async () => {
    await send({ identifier: "test@example.com", token: "123456" });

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
    await send({ identifier: "test@example.com", token: "654321" });
    expect(calls[0].body.appName).toBe("Kilingo");
  });

  it("fails explicitly when FREEBUFF_EMAIL_OTP_API_KEY is missing, without calling the provider", async () => {
    delete process.env.FREEBUFF_EMAIL_OTP_API_KEY;

    const error = await send({
      identifier: "test@example.com",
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

    const error = await send({
      identifier: "test@example.com",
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

    const error = await send({
      identifier: "test@example.com",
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
      await send({ identifier: "test@example.com", token: "444444" });
      postSpy.mockImplementation((() => {
        throw { isAxiosError: true, response: { status: 500 } };
      }) as never);
      await send({ identifier: "test@example.com", token: "555555" }).catch(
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
