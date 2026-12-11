/* INVITATION À PROTÉGER SON COMPTE — politique PURE, partagée serveur/client.

   Le parcours invité de Kɪ́LINGO est le parcours « sans compte » : un compte
   Convex Auth anonyme, avec un `userId`, un pseudo, des langues et une
   progression. Ce n'est PAS une démonstration. L'invitation est proposée
   après 7 jours de vie du compte, puis au plus une fois par jour, et
   reportée de 7 jours quand l'utilisateur choisit « Plus tard ».

   La date de création (`users._creationTime`) sert UNIQUEMENT à décider
   quand afficher l'invitation. Elle n'est jamais une date d'activité et ne
   participe jamais à la purge des invités (celle-ci exige `lastSeenAt`). */

import { hasEmailIdentity } from "./accountIdentity";

export const GUEST_PROTECTION_DELAY_MS = 7 * 86_400_000;
export const GUEST_PROTECTION_REMINDER_MS = 7 * 86_400_000;

export type GuestProtectionPrompt = {
  firstShownAt: number;
  lastShownAt: number;
  nextPromptAt?: number;
  shownCount: number;
};

export type GuestProtectionInput = {
  now: number;
  accountCreatedAt: number;
  isAnonymous?: boolean;
  isDemo?: boolean;
  accountType?: string;
  email?: string;
  emailVerificationTime?: number;
  role?: string;
  prompt?: GuestProtectionPrompt;
  /**
   * `true` quand l'écran courant est une surface d'apprentissage active
   * (quiz, vocabulaire, conversation IA, leçon). L'invitation ne doit
   * jamais interrompre une session : la politique refuse alors l'affichage.
   */
  learningSurfaceActive?: boolean;
};

/** Même jour calendaire UTC : empêche deux invitations le même jour. */
export function isSameUtcDay(a: number, b: number): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.floor(a / 86_400_000) === Math.floor(b / 86_400_000);
}

/**
 * Décide si l'invitation peut être affichée. Toute ambiguïté protège :
 * un compte non anonyme, marqué démo/test/staff, portant déjà un e-mail ou
 * un rôle n'est jamais invité à « protéger » ce qui l'est déjà.
 */
export function canOfferGuestProtection(
  input: GuestProtectionInput,
): boolean {
  if (input.learningSurfaceActive === true) return false;
  if (input.isAnonymous !== true) return false;
  if (input.isDemo === true) return false;
  if (input.role !== undefined) return false;
  if (
    input.accountType === "demo" ||
    input.accountType === "test" ||
    input.accountType === "staff" ||
    input.accountType === "email"
  ) {
    return false;
  }
  if (hasEmailIdentity(input)) return false;
  if (!Number.isFinite(input.accountCreatedAt)) return false;
  if (input.now - input.accountCreatedAt < GUEST_PROTECTION_DELAY_MS) {
    return false;
  }
  const prompt = input.prompt;
  if (prompt?.nextPromptAt !== undefined && input.now < prompt.nextPromptAt) {
    return false;
  }
  if (prompt !== undefined && isSameUtcDay(prompt.lastShownAt, input.now)) {
    return false;
  }
  return true;
}

/** Prochaine invitation après un report explicite. */
export function nextProtectionPromptAt(now: number): number {
  return now + GUEST_PROTECTION_REMINDER_MS;
}

/** Ajoute une trace d'affichage sans changer la date de report éventuelle. */
export function recordPromptShown(
  prompt: GuestProtectionPrompt | undefined,
  now: number,
): GuestProtectionPrompt {
  return {
    firstShownAt: prompt?.firstShownAt ?? now,
    lastShownAt: now,
    nextPromptAt: prompt?.nextPromptAt,
    shownCount: (prompt?.shownCount ?? 0) + 1,
  };
}
