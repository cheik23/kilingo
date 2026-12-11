/* P037.2 — FOURNISSEUR `email-otp` SÉCURISÉ.
 *
 * AVANT
 * `Email({ id: "email-otp" })` : dans `@convex-dev/auth` 0.0.96, le simple
 * appel `signIn("email-otp", { email })` exécutait `createVerificationCode`
 * → `upsertUserAndAccount`, qui écrivait `authAccounts` AVANT la validation
 * du code. L'adresse était donc réservée par le premier saisisseur.
 *
 * APRÈS
 * Un `ConvexCredentials` de même identifiant `email-otp`. Il ne fait AUCUNE
 * écriture avant la preuve : `authorize` n'est appelé qu'au moment de
 * vérifier le code.
 *   · `{ email, code }`      → connexion classique (cf. `emailLogin.ts`) ;
 *   · `{ guestLinkCode }`    → liaison d'un invité (cf. `guestEmailLink.ts`),
 *                              sur la session invitée courante.
 *
 * La vérification supplémentaire du fournisseur Email
 * (`account.providerAccountId === params.email`) disparaît avec ce
 * fournisseur : le compte n'est plus identifié par une adresse fournie par
 * le client. Il est identifié par le challenge serveur, dont l'adresse a
 * été prouvée. C'est au moins aussi strict.
 *
 * `createAccount` est appelé depuis `authorize`, le contexte recommandé par
 * sa documentation (provider `ConvexCredentials`), et jamais depuis une
 * action quelconque.
 */

import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { ConvexError } from "convex/values";
import type { ActionCtx } from "../_generated/server";
import { signInWithEmailCode } from "../emailLogin";
import { linkGuestWithCode } from "../guestEmailLink";

export const EMAIL_OTP_PROVIDER_ID = "email-otp";

export const emailOtp = ConvexCredentials({
  id: EMAIL_OTP_PROVIDER_ID,
  authorize: async (credentials, ctx) => {
    // Deux modes STRICTEMENT séparés. Un client qui envoie les deux est
    // traité comme une liaison invitée : elle exige une session invitée et
    // un challenge serveur.
    if (typeof credentials.guestLinkCode === "string") {
      const linked = await linkGuestWithCode(
        ctx as unknown as ActionCtx,
        credentials.guestLinkCode,
      );
      return { userId: linked.userId };
    }
    if (
      typeof credentials.email === "string" &&
      typeof credentials.code === "string"
    ) {
      const result = await signInWithEmailCode(
        ctx as unknown as ActionCtx,
        credentials.email,
        credentials.code,
      );
      return { userId: result.userId };
    }
    // Aucun repli permissif : sans paramètres complets, aucun compte n'est
    // créé, aucune session n'est ouverte.
    throw new ConvexError("email_login_invalid_request");
  },
});
