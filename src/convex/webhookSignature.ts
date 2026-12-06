"use node";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Vérification de la signature `X-Signature` d'un webhook Lemon Squeezy.
 *
 * Isolée du module d'actions (runtime Node) pour être testable sans base ni
 * déploiement. La signature porte sur le corps BRUT, octet pour octet :
 * re-sérialiser l'objet JSON invaliderait une signature pourtant correcte.
 *
 * Comparaison à temps constant. `timingSafeEqual` lève si les deux tampons
 * n'ont pas la même longueur : on compare donc les longueurs d'abord.
 */
export function verifyWebhookSignature(
  raw: string,
  signature: string,
  secret: string,
): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
