/**
 * RÉPONSE ESTAMPILLÉE PAR SA REQUÊTE
 *
 * Une réponse asynchrone n'est valable que pour la clé qui l'a demandée
 * (terme corrigé, langue cible, tentative). Sans cette estampille, la
 * définition du terme précédent reste affichée pendant le chargement du
 * suivant — c'est le défaut corrigé dans l'Atlas.
 *
 * Fonctions pures, hors React : la dérivation est testable seule.
 */

export type KeyedAnswer<T> = { key: string; value: T };

/** Valeur de la clé courante, ou `undefined` si la réponse est d'une autre clé. */
export function keyedValue<T>(
  answer: KeyedAnswer<T> | null,
  key: string,
  enabled: boolean,
): T | undefined {
  if (!enabled) return undefined;
  return answer?.key === key ? answer.value : undefined;
}

/** Vrai tant qu'aucune réponse n'existe pour la clé courante. */
export function keyedPending<T>(
  answer: KeyedAnswer<T> | null,
  key: string,
  enabled: boolean,
): boolean {
  return enabled && answer?.key !== key;
}
