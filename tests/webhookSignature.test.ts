/**
 * WEBHOOK LEMON SQUEEZY — vérification HMAC.
 *
 * Le webhook est la SEULE porte qui active Premium. Ce fichier prouve, sans
 * clé ni prestataire :
 *  · une signature correcte (hex, minuscules) est acceptée ;
 *  · un corps modifié, une signature modifiée ou une signature de longueur
 *    différente sont refusés ;
 *  · une signature absente, un secret absent ou une signature vide sont
 *    refusés — jamais « accepté par défaut ».
 *
 * Le test n'affirme rien sur l'activation d'un abonnement : elle exige une
 * charge utile signée par le prestataire et n'est pas simulée ici.
 */
import { describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { verifyWebhookSignature } from "../src/convex/webhookSignature";

const SECRET = "test-webhook-secret-not-a-real-key";
const PAYLOAD = JSON.stringify({
  meta: { event_name: "subscription_created" },
  data: { type: "subscriptions", id: "42", attributes: { status: "active" } },
});

const sign = (raw: string, secret = SECRET) =>
  createHmac("sha256", secret).update(raw).digest("hex");

describe("verifyWebhookSignature", () => {
  test("accepte la signature exacte du corps brut", () => {
    expect(verifyWebhookSignature(PAYLOAD, sign(PAYLOAD), SECRET)).toBe(true);
  });

  test("refuse un corps modifié après signature", () => {
    const signature = sign(PAYLOAD);
    const tampered = PAYLOAD.replace("active", "expired");
    expect(verifyWebhookSignature(tampered, signature, SECRET)).toBe(false);
  });

  test("refuse une signature calculée avec un autre secret", () => {
    expect(
      verifyWebhookSignature(PAYLOAD, sign(PAYLOAD, "autre-secret"), SECRET),
    ).toBe(false);
  });

  test("refuse une signature de mauvaise longueur sans lever", () => {
    expect(verifyWebhookSignature(PAYLOAD, "abcd", SECRET)).toBe(false);
  });

  test("refuse une signature absente ou un secret absent", () => {
    expect(verifyWebhookSignature(PAYLOAD, "", SECRET)).toBe(false);
    expect(verifyWebhookSignature(PAYLOAD, sign(PAYLOAD), "")).toBe(false);
  });

  test("refuse une signature en majuscules (format non émis)", () => {
    expect(
      verifyWebhookSignature(PAYLOAD, sign(PAYLOAD).toUpperCase(), SECRET),
    ).toBe(false);
  });
});
