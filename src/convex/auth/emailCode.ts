/* CODE E-MAIL — primitives partagées par les deux parcours.
 *
 * P037.2 : le parcours classique `/auth` et la liaison d'un invité (P037.1)
 * utilisent le même format de preuve temporaire :
 *   · code numérique à 6 chiffres, généré par le CSPRNG du runtime ;
 *   · sel aléatoire de 128 bits par challenge ;
 *   · empreinte HMAC-SHA256 avec un secret SERVEUR (jamais en base, jamais
 *     renvoyé au client) ;
 *   · comparaison à durée constante.
 *
 * Le code en clair ne quitte jamais l'action qui l'a généré ou qui le
 * vérifie : aucune mutation Convex ne le reçoit. Seules l'empreinte et le
 * sel entrent en base.
 *
 * Aucune valeur de secret par défaut : sans secret serveur, la demande
 * échoue AVANT toute écriture.
 */

import { ConvexError } from "convex/values";
import { hmac } from "@oslojs/crypto/hmac";
import { SHA256 } from "@oslojs/crypto/sha2";
import { generateRandomString, type RandomReader } from "@oslojs/crypto/random";

/** 6 chiffres : court à recopier, 10^6 combinaisons avec 5 essais max. */
export const EMAIL_CODE_LENGTH = 6;
/** Durée de vie courte : le code ne sert qu'à une preuve de possession. */
export const EMAIL_CODE_TTL_MS = 10 * 60_000;
/** Cinq soumissions maximum, code correct compris. */
export const EMAIL_CODE_MAX_ATTEMPTS = 5;
/** Fenêtre glissante de limitation des demandes. */
export const EMAIL_CODE_REQUEST_WINDOW_MS = 60 * 60_000;
export const EMAIL_CODE_MIN_REQUEST_INTERVAL_MS = 60_000;
export const EMAIL_CODE_MAX_REQUESTS_PER_WINDOW = 5;
/** Borne de lecture des challenges actifs d'une adresse. */
export const EMAIL_CODE_MAX_ACTIVE = EMAIL_CODE_MAX_REQUESTS_PER_WINDOW;

export const EMAIL_CODE_HEX_HASH = /^[0-9a-f]{64}$/;
export const EMAIL_CODE_HEX_SALT = /^[0-9a-f]{32}$/;
export const EMAIL_CODE_FORMAT = /^[0-9]{6}$/;

const randomReader: RandomReader = {
  read(bytes: Uint8Array) {
    crypto.getRandomValues(bytes);
  },
};

/** Code à 6 chiffres, généré par le CSPRNG du runtime. */
export function generateEmailCode(): string {
  return generateRandomString(randomReader, "0123456789", EMAIL_CODE_LENGTH);
}

/** Sel de 128 bits : deux challenges identiques n'ont pas le même hash. */
export function generateEmailCodeSalt(): string {
  return generateRandomString(randomReader, "0123456789abcdef", 32);
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

/**
 * Secret serveur de l'empreinte. `GUEST_EMAIL_LINK_SECRET` est dédié aux
 * challenges ; à défaut, la clé du fournisseur d'e-mail est utilisée (elle
 * est de toute façon nécessaire pour envoyer le code). Aucune valeur par
 * défaut : sans secret, l'appelant échoue AVANT toute écriture.
 *
 * `errorCode` est le code stable attendu par l'interface du parcours
 * appelant : `guest_email_link_not_configured` ou
 * `email_login_not_configured`.
 */
export function emailCodeSecret(errorCode: string): string {
  const secret =
    process.env.GUEST_EMAIL_LINK_SECRET ??
    process.env.FREEBUFF_EMAIL_OTP_API_KEY;
  if (!secret) throw new ConvexError(errorCode);
  return secret;
}

/** HMAC-SHA256(secret, sel + adresse normalisée + code). */
export function hashEmailCode(
  secret: string,
  salt: string,
  email: string,
  code: string,
): string {
  const encoder = new TextEncoder();
  const message = encoder.encode(`${salt}\n${email}\n${code}`);
  return toHex(hmac(SHA256, encoder.encode(secret), message));
}

/** Comparaison à durée constante de deux empreintes hexadécimales. */
export function sameEmailCodeHash(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}
