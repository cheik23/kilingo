/* Détection d'une variable d'environnement serveur absente.

   Convex renvoie ce texte quand un déploiement n'a pas la variable demandée :

     Missing environment variable `JWT_PRIVATE_KEY`

   Ce n'est pas une régression applicative : le code est correct, c'est
   l'environnement du déploiement qui est incomplet. La recette le classe donc
   « bloqué » (code 3) au lieu de « échec » — sans jamais le compter comme un
   succès. Le motif est volontairement étroit (nom en MAJUSCULES entre
   backticks) pour qu'une erreur applicative qui citerait la phrase ne soit pas
   requalifiée par accident.

   Module séparé du pilote pour être testable sans lancer de requête. */

export const CONFIG_GAP_PATTERN = /Missing environment variable `([A-Z0-9_]+)`/;

/* Le fournisseur OTP lève un autre texte, tout aussi explicite :

     FREEBUFF_EMAIL_OTP_API_KEY is not set: refusing to send OTP emails.

   Même nature (environnement incomplet, code correct), donc même classement.
   Le motif exige un nom en MAJUSCULES avec au moins un underscore et le verbe
   exact « is not set » : une erreur applicative qui dirait « le champ is not
   set » ne peut pas être requalifiée par accident. */
export const CONFIG_GAP_UNSET_PATTERN = /\b([A-Z][A-Z0-9_]*_[A-Z0-9_]+) is not set\b/;

/** Nom de la variable manquante, ou `null` si l'erreur n'en est pas une. */
export function configGap(error) {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const match = raw.match(CONFIG_GAP_PATTERN) ?? raw.match(CONFIG_GAP_UNSET_PATTERN);
  return match ? match[1] : null;
}

/** Message destiné au bilan (aucune valeur, seulement le nom). */
export function describeConfigGap(name) {
  return `Backend Development incomplet : variable ${name} absente (configuration externe)`;
}
