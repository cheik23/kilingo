/* ═══════════════════════════════════════════════════════════════════════
   BUDGETS DE RÉPONSE DE L'ATLAS — une seule source de vérité.

   Constat de recette : sur un terme inconnu, le fallback honnête a mis
   jusqu'à 60,7 s en cache froid. La cascade avait des délais PAR REQUÊTE
   (6 s côté client, 60 s côté Groq) mais aucun budget GLOBAL : chaque étage
   pouvait consommer son délai plein, et le dernier étage Groq démarrait avec
   `AbortSignal.timeout(60_000)` — d'où le plafond observé.

   Ici : un seul budget par recherche. Chaque requête unitaire reçoit
   `min(délai habituel, temps restant)`, et un étage qui n'a plus le temps de
   répondre utilement n'est pas lancé du tout. Dépassement ⇒ l'interface dit
   la vérité et propose de réessayer ; jamais de définition inventée.
   ═══════════════════════════════════════════════════════════════════════ */

/** Budget total d'une recherche Atlas côté interface (fallback compris). */
export const ATLAS_SEARCH_BUDGET_MS = 12_000;

/** Budget du dictionnaire dynamique (action Convex) pour la même recherche. */
export const ATLAS_DYNAMIC_BUDGET_MS = 9_000;

/** Budget de la résolution locale + sources externes du dictionnaire client. */
export const WORD_LOOKUP_BUDGET_MS = 8_000;

/** En dessous, une requête n'a plus le temps de rendre un résultat utile. */
export const MIN_USEFUL_REQUEST_MS = 700;

export type LookupBudget = {
  /** Budget relatif, en millisecondes, à partir de maintenant. */
  budgetMs?: number;
  /** Échéance absolue (epoch ms) — prioritaire sur `budgetMs`. */
  deadline?: number;
};

/** Échéance absolue d'une opération, à partir d'un budget relatif ou absolu. */
export function deadlineFrom(
  budget?: LookupBudget,
  fallbackMs: number = WORD_LOOKUP_BUDGET_MS,
  now: number = Date.now(),
): number {
  if (typeof budget?.deadline === "number") return budget.deadline;
  return now + (budget?.budgetMs ?? fallbackMs);
}

/** Temps restant avant l'échéance, jamais négatif. */
export function remainingMs(deadline: number, now: number = Date.now()): number {
  return Math.max(0, deadline - now);
}

/**
 * Délai d'une requête unitaire, borné par le budget global restant.
 * `null` ⇒ il n'y a plus assez de temps : l'appel ne doit pas être lancé.
 */
export function boundedTimeout(
  deadline: number,
  capMs = 6_000,
  floorMs: number = MIN_USEFUL_REQUEST_MS,
  now: number = Date.now(),
): number | null {
  const left = remainingMs(deadline, now);
  if (left < floorMs) return null;
  return Math.min(capMs, left);
}

/** Une échéance est-elle dépassée (ou trop proche pour agir) ? */
export function isExhausted(
  deadline: number,
  floorMs: number = MIN_USEFUL_REQUEST_MS,
  now: number = Date.now(),
): boolean {
  return remainingMs(deadline, now) < floorMs;
}
