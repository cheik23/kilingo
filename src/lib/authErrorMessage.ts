/* Messages d'erreur d'authentification destinés à l'interface.

   Deux situations très différentes produisaient le même texte :

   - un code réellement faux (« Could not verify code ») → l'utilisateur doit
     corriger sa saisie ;
   - une panne ou une configuration serveur incomplète (par exemple
     « Missing environment variable `JWT_PRIVATE_KEY` ») → ressaisir le code
     ne changera rien.

   Afficher « Le code de vérification est incorrect » dans le second cas est
   doublement nuisible : l'utilisateur cherche une faute de frappe inexistante,
   et un backend mal configuré passe pour un problème de saisie. Ces messages
   ne relaient jamais le texte serveur brut, qui peut nommer une variable
   d'environnement interne. */

import { getAuthCopy } from "./i18n.auth";

const INVALID_CODE =
  /could not verify code|invalid (?:verification )?code|code (?:de vérification )?incorrect/i;

const RATE_LIMITED = /too many|rate.?limit|\b429\b/i;

/** Borne dépassée : le serveur n'a pas répondu dans le délai imparti. */
const TIMED_OUT = /timed out|timeout|met trop de temps/i;

function isTimeout(error: unknown, raw: string): boolean {
  return (
    (error instanceof Error && error.name === "TimeoutError") ||
    TIMED_OUT.test(raw)
  );
}

/** Texte affiché sous le champ OTP. */
export function otpErrorMessage(error: unknown, lang = "fr"): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const copy = getAuthCopy(lang);
  if (isTimeout(error, raw)) return copy.timeout;
  if (INVALID_CODE.test(raw)) return copy.invalidCode;
  return copy.unavailable;
}

/** Texte affiché après une demande d'envoi de code. */
export function emailRequestErrorMessage(error: unknown, lang = "fr"): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const copy = getAuthCopy(lang);
  if (isTimeout(error, raw)) return copy.timeout;
  if (RATE_LIMITED.test(raw)) return copy.rateLimited;
  return copy.sendFailed;
}
