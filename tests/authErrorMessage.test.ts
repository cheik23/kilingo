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
