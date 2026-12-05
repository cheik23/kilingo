/**
 * Porte d'entrée de l'onboarding.
 *
 * Règle métier : l'onboarding prend la main tant qu'AUCUNE langue de focus
 * n'est active — et non « aucune ligne `userLanguages` ». Un compte peut
 * conserver des langues enregistrées puis les désactiver (FocusDialog ou
 * `learning.switchFocus`) : les lignes existent, le focus manque, et
 * l'onboarding doit se déclencher.
 *
 * `myLanguages` vaut `undefined` pendant le chargement et `null` pour un
 * visiteur non connecté : dans ces deux cas la réponse est `false`, pour ne
 * jamais afficher l'onboarding sur un état que l'on ne connaît pas encore.
 */
export type LanguagesSnapshot =
  | {
      rows: readonly unknown[];
      activeFocus: readonly string[];
    }
  | null
  | undefined;

export function needsFocusOnboarding(myLanguages: LanguagesSnapshot): boolean {
  if (!myLanguages) return false;
  // `rows` est volontairement ignoré : seule l'activation fait foi.
  return myLanguages.activeFocus.length === 0;
}
