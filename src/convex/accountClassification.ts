/* CLASSIFICATION DES COMPTES — une seule règle, persistée et vérifiable.

   Le parcours « sans compte » de Kɪ́LINGO est un vrai compte INVITÉ :
   compte Convex Auth anonyme, `userId` stable, pseudo, langues, progression.
   Ce n'est PAS une démonstration. Aucun code ne convertit un invité en démo
   et aucun registre de démos n'existe.

   `isAnonymous` seul ne prouve PAS qu'un compte est supprimable : le
   fournisseur anonyme et un éventuel compte artificiel explicitement marqué
   `isDemo` partagent ce drapeau. La purge s'appuie donc sur un type PERSISTÉ
   (`users.accountType`), écrit par `users.touchActivity` au premier signal
   d'activité authentifié, et sur des marqueurs explicites (`users.isDemo`,
   `users.role`).

   Règle d'or : un statut absent, contradictoire ou inconnu PROTÈGE le
   compte. Seul `accountType === "guest"` est candidat à la suppression,
   et uniquement si tous les autres contrôles concordent.

   Types :
   - `guest`  : invité confirmé, sans e-mail, sans rôle ;
   - `demo`   : compte artificiel explicitement marqué `isDemo` — protégé ;
   - `email`  : compte e-mail (y compris un invité converti) ;
   - `staff`  : administrateur ou opérateur (tout rôle attribué) ;
   - `test`   : compte de test d'exploitation, exclu du nettoyage ;
   - `unknown`: type absent, incomplet ou contradictoire — protégé.
*/

import { v } from "convex/values";
import { hasEmailIdentity } from "../lib/accountIdentity";

// Ré-export : les appelants serveur existants gardent leur import.
export { hasEmailIdentity };

export const ACCOUNT_TYPES = [
  "guest",
  "email",
  "demo",
  "staff",
  "test",
  "unknown",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const accountTypeValidator = v.union(
  v.literal("guest"),
  v.literal("email"),
  v.literal("demo"),
  v.literal("staff"),
  v.literal("test"),
  v.literal("unknown"),
);

/** Champs strictement nécessaires à la classification (aucune donnée lue en plus). */
export type AccountIdentity = {
  isAnonymous?: boolean;
  email?: string;
  emailVerificationTime?: number;
  role?: string;
  accountType?: AccountType;
  isDemo?: boolean;
  /**
   * Identité e-mail trouvée dans `authAccounts` pour ce compte. Ce champ
   * n'est PAS stocké dans `users` : l'appelant serveur le renseigne après
   * lecture de la table d'authentification. `true` protège le compte même
   * quand `users.email` est vide (identité non vérifiée, partielle ou
   * incohérente).
   */
  authEmailIdentity?: boolean;
};

/**
 * Type dérivé du compte, sans écriture. Sert à l'inventaire du dry-run.
 * L'ordre des règles est significatif : un marqueur de démonstration ou de
 * test prime toujours sur les autres champs.
 */
export function classifyAccount(user: AccountIdentity): AccountType {
  // Marqueur explicite d'un compte artificiel. Il prime sur `guest`, `email`
  // ou un rôle : une contradiction est traitée comme protégée.
  if (user.isDemo === true) return "demo";
  if (user.accountType === "demo") return "demo";
  if (user.accountType === "test") return "test";
  // Tout rôle attribué (admin, membre, utilisateur) est un compte
  // d'exploitation : jamais un invité temporaire.
  if (user.role !== undefined) return "staff";
  if (user.accountType === "staff") return "staff";
  if (user.authEmailIdentity === true) return "email";
  if (hasEmailIdentity(user)) {
    // Un document qui se déclare invité alors qu'il porte une identité
    // e-mail est contradictoire : on ne tranche pas en faveur de la purge.
    return user.accountType === "guest" ? "unknown" : "email";
  }
  if (user.accountType === "email") return "unknown";
  if (user.isAnonymous === true) {
    // Un compte invité historique sans `accountType` reste classé invité
    // pour l'INVENTAIRE, mais la purge exige le type persisté (voir
    // `guestPurgeBlockReason`).
    return user.accountType === undefined || user.accountType === "guest"
      ? "guest"
      : "unknown";
  }
  return "unknown";
}

/**
 * Raison exacte pour laquelle un compte est exclu de la purge.
 * `null` = les contrôles concordent, le compte est un invité temporaire
 * supprimable (sous réserve du délai de 28 jours).
 *
 * L'ordre suit la mission : démonstration, type persisté, rôle, e-mail,
 * anonymat, cohérence globale.
 */
export function guestPurgeBlockReason(user: AccountIdentity): string | null {
  if (user.isDemo === true || user.accountType === "demo") return "demo";
  if (user.accountType === undefined) return "unclassified";
  if (user.accountType !== "guest") return `account_type:${user.accountType}`;
  if (user.role !== undefined) return "privileged_role";
  if (user.authEmailIdentity === true) return "email_identity";
  if (hasEmailIdentity(user)) return "email_identity";
  if (user.isAnonymous !== true) return "not_anonymous";
  if (classifyAccount(user) !== "guest") return "contradictory_status";
  return null;
}

/** Compte explicitement marqué comme démonstration artificielle. */
export function isDemoAccount(user: AccountIdentity): boolean {
  return classifyAccount(user) === "demo";
}

/** Invité confirmé par la dérivation (inventaire seulement). */
export function isGuestAccount(user: AccountIdentity): boolean {
  return classifyAccount(user) === "guest";
}

/** Invité supprimable : type persisté + tous les contrôles concordants. */
export function isPurgeableGuest(user: AccountIdentity): boolean {
  return guestPurgeBlockReason(user) === null;
}
