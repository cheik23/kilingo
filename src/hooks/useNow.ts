import { useSyncExternalStore } from "react";

/* ═══════════════════════════════════════════════════════════════════════
   HORLOGE PARTAGÉE — lire l'heure sans appeler `Date.now()` pendant le rendu.

   Un `Date.now()` dans le rendu rend le composant non idempotent : deux
   rendus du même état peuvent afficher un compte à rebours différent, et
   React Compiler ne peut pas mémoriser le composant. Ici l'horloge est un
   store externe : le rendu lit une valeur déjà calculée, et l'abonnement
   (effet) la rafraîchit à intervalle fixe.

   Un seul minuteur pour toute l'application, arrêté dès qu'il n'y a plus
   d'abonné. Résolution : 30 s — suffisante pour des jours restants, et
   invisible pour l'utilisateur.
   ═══════════════════════════════════════════════════════════════════════ */

const TICK_MS = 30_000;

let snapshot = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function readClock(): number {
  // Premier abonné (ou premier rendu) : on fige l'heure une seule fois.
  if (snapshot === 0) snapshot = Date.now();
  return snapshot;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (timer === null) {
    snapshot = Date.now();
    timer = setInterval(() => {
      snapshot = Date.now();
      for (const notify of listeners) notify();
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Heure courante (epoch ms), rafraîchie toutes les 30 s. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, readClock, readClock);
}
