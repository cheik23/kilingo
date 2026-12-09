/* IDENTITÉ PUBLIQUE — une seule règle, partagée par le backend.

   Le pseudonyme choisi pendant l'onboarding vit dans `users.displayName`.
   Les comptes invités créés par le fournisseur anonyme n'ont JAMAIS de
   `users.name` : lire `name` en premier affichait donc « KILINGO » pour
   tous les invités, alors que leur pseudo était bien enregistré.

   Ce module est la source de vérité unique :
   - `normalizeDisplayName` / `isValidDisplayName` : validation serveur ;
   - `publicDisplayName` : ordre de lecture pour TOUT affichage public
     (profil, classement, top 10, espace personnel).

   Aucune adresse e-mail ne sert de nom public : le classement est lisible
   par tous les comptes, une adresse n'a rien à y faire. */

export const DISPLAY_NAME_MIN = 3;
export const DISPLAY_NAME_MAX = 20;

/** Nom de marque, jamais un pseudo personnel. */
export const PUBLIC_NAME_FALLBACK = "KILINGO";

export type PublicNameSource = {
  displayName?: string;
  name?: string;
};

/**
 * Forme canonique d'un pseudo : Unicode NFC, espaces multiples réduits à un
 * seul, bords nettoyés. «  Baba   Street  » devient « Baba Street ».
 */
export function normalizeDisplayName(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/gu, " ").trim();
}

/**
 * Longueur perçue par l'utilisateur : points de code Unicode, pas unités
 * UTF-16. « Léa » vaut 3, « 👍🏽 » vaut 2 (et non 4).
 */
export function countDisplayNameCharacters(value: string): number {
  return Array.from(value).length;
}

/**
 * Un pseudo valide fait 3 à 20 points de code, contient au moins une lettre
 * ou un chiffre, et aucun caractère de contrôle (retour à la ligne, NUL…).
 * Les accents et les alphabets non latins passent sans transformation.
 */
export function isValidDisplayName(value: string): boolean {
  const length = countDisplayNameCharacters(value);
  if (length < DISPLAY_NAME_MIN || length > DISPLAY_NAME_MAX) return false;
  if (/[\p{Cc}]/u.test(value)) return false;
  return /[\p{L}\p{N}]/u.test(value);
}

/**
 * Nom public d'un compte. `displayName` gagne TOUJOURS sur `name` (nom
 * éventuel du fournisseur d'authentification).
 */
export function publicDisplayName(
  user: PublicNameSource | null | undefined,
): string {
  for (const candidate of [user?.displayName, user?.name]) {
    const trimmed = candidate?.trim();
    if (trimmed) return trimmed;
  }
  return PUBLIC_NAME_FALLBACK;
}
