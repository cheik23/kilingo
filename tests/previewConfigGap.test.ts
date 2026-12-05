import { describe, expect, test } from "bun:test";

import {
  configGap,
  describeConfigGap,
} from "../scripts/preview/config-gap.mjs";

/* La recette Preview sort en 3 (« bloqué ») quand une variable serveur
   manque, et en 1 (« échec ») pour tout le reste. Une régression ici
   masquerait un vrai bug applicatif derrière un statut « bloqué ». */

describe("configGap", () => {
  test("reconnaît la variable nommée par Convex", () => {
    expect(
      configGap(
        new Error(
          "Server Error Uncaught Error: Missing environment variable `JWT_PRIVATE_KEY` at requireEnv",
        ),
      ),
    ).toBe("JWT_PRIVATE_KEY");
    expect(configGap(new Error("Missing environment variable `JWKS`"))).toBe("JWKS");
    expect(configGap("Missing environment variable `SITE_URL`")).toBe("SITE_URL");
  });

  test("reconnaît le refus d'envoi OTP quand la clé serveur manque", () => {
    // Texte réel levé par src/convex/auth/emailOtp.ts (aucune valeur).
    expect(
      configGap(
        new Error(
          "Server Error Uncaught Error: FREEBUFF_EMAIL_OTP_API_KEY is not set: refusing to send OTP emails.",
        ),
      ),
    ).toBe("FREEBUFF_EMAIL_OTP_API_KEY");
  });

  test("ne classe pas une erreur applicative en blocage de configuration", () => {
    for (const message of [
      "Could not verify code",
      "quota_shadow",
      "stale_review",
      "le bundle ne référence pas le backend attendu",
      // Phrase citée sans nom de variable : pas un manque de configuration.
      "Missing environment variable",
      // Nom en minuscules ou hors backticks : pas le format Convex.
      "missing environment variable `jwt_private_key`",
      "Missing environment variable JWT_PRIVATE_KEY",
      // « is not set » sans nom de variable en MAJUSCULES : reste un échec.
      "the code is not set: refusing to continue",
      "Email is not set",
      "",
    ]) {
      expect(configGap(new Error(message)), message).toBeNull();
    }
    expect(configGap(undefined)).toBeNull();
    expect(configGap(null)).toBeNull();
  });

  test("le message de bilan ne contient que le nom, jamais une valeur", () => {
    const text = describeConfigGap("FREEBUFF_EMAIL_OTP_API_KEY");
    expect(text).toContain("FREEBUFF_EMAIL_OTP_API_KEY");
    // Aucune valeur, aucun secret : la phrase ne porte que le nom.
    expect(text).not.toContain("=");
    expect(text).not.toMatch(/Bearer|sk_|x-api-key/i);
  });
});
