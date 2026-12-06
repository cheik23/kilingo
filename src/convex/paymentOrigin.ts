/**
 * Origine de retour après paiement — allowlist, jamais une simple URL.
 *
 * `origin` vient du navigateur (`window.location.origin`). Le serveur ne
 * peut pas le valider par lui-même, mais il connaît les origines publiques
 * configurées (`APP_URL`, `SITE_URL`). Sans allowlist, un client pouvait
 * fournir `https://evil.example` et faire rediriger la page de paiement
 * Lemon Squeezy vers ce domaine après un achat : c'est un open redirect
 * exploitable pour du harcèlement ou du phishing.
 *
 * Règle : une origine n'est acceptée que si elle correspond EXACTEMENT à
 * une origine configurée (schéma + hôte + port). Aucune valeur par défaut
 * n'est inventée ; sans configuration, aucun retour n'est posé.
 */

/** Normalise une URL en origine `http(s)`, ou `null`. */
export function normalizeOrigin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Résout l'origine de retour.
 *
 * @param requested origine demandée par le client, ou `undefined` pour
 *   utiliser la première origine configurée ;
 * @param configured `APP_URL`, `SITE_URL`… (les valeurs absentes sont
 *   ignorées).
 * @returns l'origine normalisée si elle est autorisée, sinon `null`.
 */
export function resolveReturnOrigin(
  requested: string | null | undefined,
  configured: Array<string | null | undefined>,
): string | null {
  const allowed = new Set(
    configured.map((value) => normalizeOrigin(value)).filter((value): value is string => value !== null),
  );
  if (allowed.size === 0) return null;

  if (!requested) {
    return allowed.values().next().value ?? null;
  }

  const candidate = normalizeOrigin(requested);
  if (!candidate || !allowed.has(candidate)) return null;
  return candidate;
}
