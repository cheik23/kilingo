/* IDENTITÉ E-MAIL — prédicat pur partagé par le serveur et le client.

   Une adresse OU une date de vérification prouve une identité e-mail. Un
   document qui porte l'un des deux n'est plus un invité : il est protégé
   contre la purge et ne doit plus recevoir d'invitation à « protéger » son
   compte. */

export type EmailIdentityFields = {
  email?: string;
  emailVerificationTime?: number;
};

export function hasEmailIdentity(input: EmailIdentityFields): boolean {
  if (typeof input.email === "string" && input.email.trim() !== "") return true;
  return input.emailVerificationTime !== undefined;
}

/**
 * Identité e-mail portée par `authAccounts`, même quand `users.email` est
 * vide (état partiellement écrit, ancienne conversion, fournisseur futur).
 *
 * Règle FAIL-CLOSED : tout compte d'authentification qui n'est pas le
 * fournisseur anonyme protège le document. Une identité vérifiée, non
 * vérifiée, incohérente ou multiple protège aussi. Un tableau vide (compte
 * de test historique sans ligne d'authentification) ne protège pas.
 */
export type AuthAccountIdentityFields = {
  provider: string;
  providerAccountId?: string;
  emailVerified?: string;
  phoneVerified?: string;
};

export function hasEmailAuthIdentity(
  accounts: ReadonlyArray<AuthAccountIdentityFields>,
): boolean {
  if (accounts.length > 1) return true;
  return accounts.some((account) => {
    if (account.provider !== "anonymous") return true;
    if (account.emailVerified !== undefined) return true;
    if (account.phoneVerified !== undefined) return true;
    // Le fournisseur anonyme de Convex Auth utilise un identifiant opaque.
    // Une adresse e-mail dans ce champ est un état incohérent : protéger.
    return (
      typeof account.providerAccountId === "string" &&
      account.providerAccountId.includes("@")
    );
  });
}
