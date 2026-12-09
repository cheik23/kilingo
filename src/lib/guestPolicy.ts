/* POLITIQUE INVITÉ — valeurs partagées par le backend et l'interface.

   Module volontairement pur : aucun import Convex, aucun accès serveur.
   Il peut donc être lu par un composant React sans embarquer le moteur de
   purge. Une seule source de vérité pour la durée affichée et appliquée. */

export const GUEST_INACTIVITY_DAYS = 28;

export const GUEST_INACTIVITY_MS = GUEST_INACTIVITY_DAYS * 86_400_000;
