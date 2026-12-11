/* ADRESSE E-MAIL — normalisation unique côté client ET côté serveur.

   `@convex-dev/auth` 0.0.96 ne normalise PAS `providerAccountId` : deux
   casses différentes créeraient deux comptes d'authentification distincts
   pour la même boîte. Le formulaire et la mutation de précontrôle passent
   donc par ces deux fonctions, et le fournisseur `email-otp` refuse toute
   adresse non normalisée à la vérification (voir `authorize`).

   La validation reste volontairement simple : une adresse est acceptée si
   elle a la forme `local@domaine.tld`, sans espace et sans caractère de
   contrôle. Le fournisseur d'envoi reste seul juge de la délivrabilité. */

const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:]+@[^\s@<>()[\]\\,;:]+\.[^\s@<>()[\]\\,;:]+$/;

/** Retire les espaces de bord et passe en minuscules (sans toucher au reste). */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** `true` si l'adresse normalisée a une forme acceptable. */
export function isValidEmail(value: string): boolean {
  if (value.length < 3 || value.length > 254) return false;
  if (value !== normalizeEmail(value)) return false;
  return EMAIL_PATTERN.test(value);
}
