import { describe, expect, test } from "bun:test";

import {
  emailRequestErrorMessage,
  otpErrorMessage,
} from "../src/lib/authErrorMessage";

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

  test("panne serveur : générique, sans détail interne", () => {
    const message = emailRequestErrorMessage(
      new Error("Server Error Missing environment variable `SITE_URL`"),
    );
    expect(message).toBe("Impossible d'envoyer le code. Réessaie dans un instant.");
    expect(message).not.toContain("SITE_URL");
  });
});
