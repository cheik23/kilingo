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
  // P037.2 — codes stables du fournisseur `email-otp` sécurisé. Un code
  // faux, expiré, verrouillé ou déjà consommé reste un problème de saisie
  // pour l'utilisateur ; l'interface ne prétend jamais qu'il a raison.
  if (
    hasCode(error, "email_login_invalid_code") ||
    hasCode(error, "email_login_expired") ||
    hasCode(error, "email_login_locked") ||
    hasCode(error, "email_login_no_challenge") ||
    hasCode(error, "email_login_invalid_request")
  ) {
    return copy.invalidCode;
  }
  if (hasCode(error, "email_login_rate_limited")) return copy.rateLimited;
  if (hasCode(error, "email_conversion_not_allowed")) return CONVERSION_REFUSED;
  if (INVALID_CODE.test(raw)) return copy.invalidCode;
  return copy.unavailable;
}

/** Texte affiché après une demande d'envoi de code. */
export function emailRequestErrorMessage(error: unknown, lang = "fr"): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const copy = getAuthCopy(lang);
  if (isTimeout(error, raw)) return copy.timeout;
  if (hasCode(error, "email_already_registered")) return EMAIL_TAKEN;
  // P037.2 — la demande ne peut plus réserver l'adresse : ces codes
  // décrivent une limite ou une configuration, jamais un conflit de compte.
  if (hasCode(error, "email_login_rate_limited")) return copy.rateLimited;
  if (
    hasCode(error, "email_login_not_configured") ||
    hasCode(error, "FREEBUFF_EMAIL_OTP_API_KEY") ||
    /not configured|refusing to send/i.test(raw)
  ) {
    return copy.sendFailed;
  }
  if (RATE_LIMITED.test(raw)) return copy.rateLimited;
  return copy.sendFailed;
}

/* ── P037 : messages de la protection du compte invité ────────────────

   Les codes ci-dessous viennent du serveur (`ConvexError`). Le message
   brut n'est JAMAIS affiché : il peut nommer une variable interne. On lit
   `error.data` quand il existe, puis on cherche le code dans le message
   (le client Convex peut le préfixer). */

const EMAIL_TAKEN =
  "Cette adresse est déjà associée à un compte Kɪ́LINGO. Votre compte invité actuel n'a pas été modifié. Pour utiliser l'autre compte, déconnectez-vous, puis connectez-vous avec cette adresse.";

const CONVERSION_REFUSED =
  "Ce compte ne peut pas être converti : il possède déjà une identité ou un rôle protégé. Votre progression reste intacte.";

const NOT_CONFIGURED =
  "L'envoi d'e-mails n'est pas configuré sur ce serveur. Votre compte invité reste actif et votre progression est conservée. Réessayez plus tard.";

const SESSION_EXPIRED =
  "Votre session a expiré. Rechargez la page, puis rouvrez « Protéger ma progression ». Votre compte n'a pas été supprimé.";

function errorText(error: unknown): string {
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data?: unknown }).data;
    if (typeof data === "string") return data;
  }
  return error instanceof Error ? error.message : String(error ?? "");
}

export function hasCode(error: unknown, code: string): boolean {
  return errorText(error).includes(code);
}

/** Erreur à l'étape « recevoir le code ». */
export function emailProtectionRequestErrorMessage(
  error: unknown,
  lang = "fr",
): string {
  const copy = getAuthCopy(lang);
  const raw = errorText(error);
  if (hasCode(error, "email_already_registered")) return EMAIL_TAKEN;
  if (hasCode(error, "email_conversion_not_allowed")) {
    return CONVERSION_REFUSED;
  }
  if (hasCode(error, "email_identity_ambiguous")) {
    return "Cette adresse ne peut pas être utilisée pour le moment. Choisissez-en une autre.";
  }
  if (hasCode(error, "guest_protection_signed_out")) return SESSION_EXPIRED;
  if (hasCode(error, "email_invalid")) return "Adresse e-mail invalide.";
  if (hasCode(error, "guest_email_link_rate_limited")) return copy.rateLimited;
  if (hasCode(error, "guest_email_link_not_configured")) return NOT_CONFIGURED;
  if (hasCode(error, "guest_email_link_invalid_challenge")) {
    return copy.unavailable;
  }
  if (
    hasCode(error, "FREEBUFF_EMAIL_OTP_API_KEY") ||
    /not configured|refusing to send/i.test(raw)
  ) {
    return NOT_CONFIGURED;
  }
  if (isTimeout(error, raw)) return copy.timeout;
  if (RATE_LIMITED.test(raw)) return copy.rateLimited;
  return copy.sendFailed;
}

/** Erreur à l'étape « vérifier le code ». */
export function emailProtectionCodeErrorMessage(
  error: unknown,
  lang = "fr",
): string {
  const copy = getAuthCopy(lang);
  const raw = errorText(error);
  if (hasCode(error, "email_already_registered")) return EMAIL_TAKEN;
  if (hasCode(error, "email_conversion_not_allowed")) {
    return CONVERSION_REFUSED;
  }
  if (hasCode(error, "email_identity_ambiguous")) {
    return "Cette adresse ne peut pas être utilisée pour le moment. Choisissez-en une autre.";
  }
  if (hasCode(error, "guest_protection_signed_out")) return SESSION_EXPIRED;
  if (hasCode(error, "email_invalid")) return "Adresse e-mail invalide.";
  if (hasCode(error, "guest_email_link_no_challenge")) {
    return "Ce code n'est plus actif. Demandez un nouveau code.";
  }
  if (hasCode(error, "guest_email_link_expired")) {
    return "Ce code a expiré. Demandez un nouveau code.";
  }
  if (hasCode(error, "guest_email_link_locked")) {
    return "Trop de tentatives. Demandez un nouveau code.";
  }
  if (hasCode(error, "guest_email_link_invalid_code")) {
    return copy.invalidCode;
  }
  if (hasCode(error, "guest_email_link_not_configured")) return NOT_CONFIGURED;
  if (hasCode(error, "guest_email_link_already_consumed")) {
    return "Ce code a déjà servi. Votre compte est protégé.";
  }
  if (hasCode(error, "email_identity_mismatch")) return copy.unavailable;
  if (isTimeout(error, raw)) return copy.timeout;
  if (INVALID_CODE.test(raw)) return copy.invalidCode;
  return copy.unavailable;
}
