import { describe, expect, test } from "bun:test";

import {
  emailRequestErrorMessage,
  otpErrorMessage,
} from "../src/lib/authErrorMessage";
import { RequestTimeoutError } from "../src/lib/requestTimeout";

/* Non-régression : la page /auth annonçait « Le code de vérification est
   incorrect » pour toute erreur, y compris quand le backend répondait
   `Missing environment variable JWT_PRIVATE_KEY`. */

const UNAVAILABLE = "Connexion momentanément indisponible. Réessaie dans un instant.";

describe("otpErrorMessage", () => {
  test("un code réellement invalide reste signalé comme tel", () => {
    for (const raw of [
      "Could not verify code",
      "Invalid verification code",
      "Invalid code",
      "Code de vérification incorrect",
    ]) {
      expect(otpErrorMessage(new Error(raw))).toBe(
        "Le code de vérification est incorrect.",
      );
    }
  });

  test("une panne serveur n'est jamais présentée comme un code incorrect", () => {
    const serverError = new Error(
      "Server Error Uncaught Error: Missing environment variable `JWT_PRIVATE_KEY` at requireEnv",
    );
    const message = otpErrorMessage(serverError);
    expect(message).toBe(UNAVAILABLE);
    expect(message).not.toMatch(/incorrect/i);
    expect(message).not.toContain("JWT_PRIVATE_KEY");
    expect(message).not.toContain("Missing environment variable");
  });

  test("un serveur muet est traité comme un délai dépassé, pas comme un code faux", () => {
    const timeout = new RequestTimeoutError(15_000);
    expect(otpErrorMessage(timeout)).toBe(
      "Le serveur met trop de temps à répondre. Réessaie dans un instant.",
    );
    expect(otpErrorMessage(new Error("request timed out after 15000 ms"))).toContain(
      "trop de temps",
    );
    expect(otpErrorMessage(timeout)).not.toMatch(/incorrect/i);
  });

  test("les messages suivent la langue de la page de connexion", () => {
    expect(
      otpErrorMessage(new Error("Could not verify code"), "en"),
    ).toBe("The verification code is incorrect.");
    expect(
      otpErrorMessage(new RequestTimeoutError(15_000), "en"),
    ).toContain("too long");
    expect(otpErrorMessage(new Error("boom"), "de")).toContain(
      "vorübergehend",
    );
    // Le swahili est désormais réellement traduit, jamais un repli français.
    expect(otpErrorMessage(new Error("boom"), "sw")).toContain(
      "haupatikani",
    );
    expect(otpErrorMessage(new Error("boom"), "sw")).not.toContain(
      "indisponible",
    );
  });

  test("valeur non-Error : message générique, jamais le contenu brut", () => {
    expect(otpErrorMessage("boom")).toBe(UNAVAILABLE);
    expect(otpErrorMessage(undefined)).toBe(UNAVAILABLE);
    expect(otpErrorMessage({ message: "Missing environment variable `JWKS`" })).toBe(
      UNAVAILABLE,
    );
  });
});

describe("emailRequestErrorMessage", () => {
  test("limite de débit : message dédié", () => {
    for (const raw of ["Too many requests", "HTTP 429", "rate limit exceeded"]) {
      expect(emailRequestErrorMessage(new Error(raw))).toContain("Trop de demandes");
    }
  });

  test("fournisseur muet : délai explicite au lieu d'un « Envoi… » sans fin", () => {
    expect(emailRequestErrorMessage(new RequestTimeoutError(15_000))).toBe(
      "Le serveur met trop de temps à répondre. Réessaie dans un instant.",
    );
  });

  test("les refus d'envoi suivent aussi la langue de la page", () => {
    expect(
      emailRequestErrorMessage(new Error("Too many requests"), "en"),
    ).toContain("Too many");
    expect(emailRequestErrorMessage(new Error("boom"), "en")).toBe(
      "Could not send the code. Try again in a moment.",
    );
  });

  test("panne serveur : générique, sans détail interne", () => {
    const message = emailRequestErrorMessage(
      new Error("Server Error Missing environment variable `SITE_URL`"),
    );
    expect(message).toBe("Impossible d'envoyer le code. Réessaie dans un instant.");
    expect(message).not.toContain("SITE_URL");
  });
});

describe("messages P037.2 — /auth sécurisé", () => {
  test("un code refusé par le fournisseur sécurisé reste un code faux", async () => {
    const { ConvexError } = await import("convex/values");
    for (const code of [
      "email_login_invalid_code",
      "email_login_expired",
      "email_login_locked",
      "email_login_no_challenge",
    ]) {
      expect(otpErrorMessage(new ConvexError(code))).toBe(
        "Le code de vérification est incorrect.",
      );
    }
  });

  test("une identité ambiguë est expliquée sans détail interne", async () => {
    const { emailProtectionCodeErrorMessage } = await import(
      "../src/lib/authErrorMessage"
    );
    const { ConvexError } = await import("convex/values");
    const message = emailProtectionCodeErrorMessage(
      new ConvexError("email_identity_ambiguous"),
    );
    expect(message).toContain("ne peut pas être utilisée");
    expect(message).not.toContain("email_identity_ambiguous");
  });

  test("une demande limitée et une configuration absente restent distinctes", async () => {
    const { ConvexError } = await import("convex/values");
    expect(
      emailRequestErrorMessage(new ConvexError("email_login_rate_limited")),
    ).toContain("Trop de demandes");
    const missing = emailRequestErrorMessage(
      new ConvexError("email_login_not_configured"),
    );
    expect(missing).toBe(
      "Impossible d'envoyer le code. Réessaie dans un instant.",
    );
    expect(missing).not.toContain("email_login_not_configured");
  });
});

describe("messages de la protection P037", () => {
  test("une adresse déjà prise est expliquée sans fusion ni suppression", async () => {
    const { emailProtectionRequestErrorMessage } = await import(
      "../src/lib/authErrorMessage"
    );
    const { ConvexError } = await import("convex/values");
    const message = emailProtectionRequestErrorMessage(
      new ConvexError("email_already_registered"),
    );
    expect(message).toContain("déjà associée");
    expect(message).toContain("n'a pas été modifié");
    expect(message).not.toContain("email_already_registered");
  });

  test("une clé OTP absente est un problème de configuration, pas un code faux", async () => {
    const { emailProtectionRequestErrorMessage } = await import(
      "../src/lib/authErrorMessage"
    );
    const message = emailProtectionRequestErrorMessage(
      new Error(
        "FREEBUFF_EMAIL_OTP_API_KEY is not set: refusing to send OTP emails.",
      ),
    );
    expect(message).toContain("pas configuré");
    expect(message).toContain("compte invité reste actif");
    expect(message).not.toContain("FREEBUFF_EMAIL_OTP_API_KEY");
  });

  test("un code réellement faux reste un code faux", async () => {
    const { emailProtectionCodeErrorMessage } = await import(
      "../src/lib/authErrorMessage"
    );
    expect(emailProtectionCodeErrorMessage(new Error("Could not verify code"))).toBe(
      "Le code de vérification est incorrect.",
    );
  });

  test("une session expirée ne promet jamais une suppression", async () => {
    const { emailProtectionRequestErrorMessage } = await import(
      "../src/lib/authErrorMessage"
    );
    const { ConvexError } = await import("convex/values");
    const message = emailProtectionRequestErrorMessage(
      new ConvexError("guest_protection_signed_out"),
    );
    expect(message).toContain("session a expiré");
    expect(message).toContain("n'a pas été supprimé");
  });
});
