/**
 * Retour de paiement — allowlist d'origines.
 *
 * Le client fournit `window.location.origin` au serveur. Accepter n'importe
 * quelle URL `http(s)` permettait de faire rediriger la page de paiement
 * Lemon Squeezy vers un domaine arbitraire (« open redirect » / phishing).
 * Ces tests prouvent qu'une origine n'est acceptée que si elle est
 * configurée, et qu'aucune valeur par défaut n'est inventée.
 */
import { describe, expect, test } from "bun:test";
import {
  normalizeOrigin,
  resolveReturnOrigin,
} from "../src/convex/paymentOrigin";

const PREVIEW = "https://kilingo-preview.example";
const APP = "https://app.kilingo.example";

describe("normalizeOrigin", () => {
  test("normalise une URL web en origine", () => {
    expect(normalizeOrigin("https://preview.example/path?q=1")).toBe(
      "https://preview.example",
    );
    expect(normalizeOrigin("http://127.0.0.1:4173/app")).toBe(
      "http://127.0.0.1:4173",
    );
  });

  test("refuse un schéma non web ou une valeur invalide", () => {
    expect(normalizeOrigin("javascript:alert(1)")).toBeNull();
    expect(normalizeOrigin("file:///etc/passwd")).toBeNull();
    expect(normalizeOrigin("pas une url")).toBeNull();
    expect(normalizeOrigin("")).toBeNull();
    expect(normalizeOrigin(undefined)).toBeNull();
  });
});

describe("resolveReturnOrigin", () => {
  test("accepte une origine exactement configurée", () => {
    expect(resolveReturnOrigin(PREVIEW, [PREVIEW])).toBe(PREVIEW);
    expect(resolveReturnOrigin(`${PREVIEW}/app/space`, [APP, PREVIEW])).toBe(
      PREVIEW,
    );
  });

  test("refuse un domaine étranger, même avec le bon préfixe", () => {
    expect(resolveReturnOrigin("https://evil.example", [PREVIEW])).toBeNull();
    expect(
      resolveReturnOrigin("https://kilingo-preview.example.evil.example", [
        PREVIEW,
      ]),
    ).toBeNull();
  });

  test("refuse un changement de schéma ou de port", () => {
    expect(resolveReturnOrigin("http://kilingo-preview.example", [PREVIEW])).toBeNull();
    expect(
      resolveReturnOrigin("https://kilingo-preview.example:8443", [PREVIEW]),
    ).toBeNull();
  });

  test("sans origine demandée, utilise la première origine configurée", () => {
    expect(resolveReturnOrigin(undefined, [APP, PREVIEW])).toBe(APP);
    expect(resolveReturnOrigin(undefined, [null, "pas une url", PREVIEW])).toBe(
      PREVIEW,
    );
  });

  test("sans aucune configuration valide, ne devine rien", () => {
    expect(resolveReturnOrigin(PREVIEW, [])).toBeNull();
    expect(resolveReturnOrigin(PREVIEW, [undefined, null, "pas une url"])).toBeNull();
    expect(resolveReturnOrigin(undefined, [])).toBeNull();
  });
});
