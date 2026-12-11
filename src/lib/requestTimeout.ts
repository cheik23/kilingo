/* Borne temporelle des appels d'authentification.

   Constat de recette : quand le fournisseur de vérification e-mail ne répond
   pas (dépendance non configurée ou injoignable), l'appel d'envoi ne rejette
   jamais. Depuis P037.2, la demande passe par l'action
   `emailLogin.requestEmailCode` (et non plus par `signIn`), mais la borne
   reste nécessaire : l'écran ne doit pas rester sur « Envoi… » et le bouton
   grisé, sans message ni issue — un chargement infini, exactement le défaut
   interdit.

   Cette borne ne prétend pas annuler la requête réseau (le SDK ne l'expose
   pas) : elle rend la main à l'interface, affiche une erreur compréhensible
   et réactive les commandes. Si la réponse arrive plus tard, la restauration
   de session suit son cours normal. */

export class RequestTimeoutError extends Error {
  constructor(ms: number) {
    super(`request timed out after ${ms} ms`);
    this.name = "TimeoutError";
  }
}

export const AUTH_REQUEST_TIMEOUT_MS = 15_000;

export function withTimeout<T>(
  promise: Promise<T>,
  ms: number = AUTH_REQUEST_TIMEOUT_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RequestTimeoutError(ms)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}
