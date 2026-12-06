import { lazy, type ComponentType } from "react";

/* ═══════════════════════════════════════════════════════════════════════
   CHARGEMENT DE ROUTE ROBUSTE — plus de mascotte figée sur un chunk mort

   Un `React.lazy()` qui échoue (hash d'ancien build après déploiement,
   coupure réseau, service worker obsolète) laissait le `<Suspense>` sur
   son fallback. Trois tentatives, dans cet ordre :

     1. nouvel essai immédiat du même import (échec transitoire) ;
     2. UN rechargement complet de la page, au plus une fois par minute
        (sessionStorage) — c'est ce qui récupère un hash de chunk périmé ;
     3. si l'import échoue encore, l'erreur est propagée à l'ErrorBoundary
        (message lisible + Recharger), jamais un écran vide.

   Aucun délai n'est masqué : le BootScreen du `<Suspense>` affiche une
   option de réessai après 12 s, même si la promesse ne se règle jamais.
   ═══════════════════════════════════════════════════════════════════════ */

const RELOAD_MARKER = "kilingo.chunkReloadAt";
const RELOAD_COOLDOWN_MS = 60_000;

function isChunkError(err: unknown): boolean {
  const message =
    err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i.test(
    message,
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  name = "route",
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (first) {
      console.warn(`[boot] chargement du module "${name}" échoué — nouvel essai`, first);
      if (!isChunkError(first)) throw first;
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        return await factory();
      } catch (second) {
        // Un ancien hash ne se répare pas en réessayant : un rechargement
        // complet va chercher l'index.html courant. Une seule fois par
        // minute pour éviter une boucle de rechargement.
        let lastReload = 0;
        try {
          lastReload = Number(sessionStorage.getItem(RELOAD_MARKER) ?? 0) || 0;
        } catch {
          lastReload = 0;
        }
        if (Date.now() - lastReload > RELOAD_COOLDOWN_MS) {
          try {
            sessionStorage.setItem(RELOAD_MARKER, String(Date.now()));
          } catch {
            /* sans sessionStorage : on recharge quand même une fois */
          }
          console.warn(`[boot] module "${name}" introuvable — rechargement complet`);
          window.location.reload();
          // Promesse volontairement non résolue pendant la navigation.
          return new Promise<{ default: T }>(() => undefined);
        }
        console.error(`[boot] module "${name}" définitivement indisponible`, second);
        throw second;
      }
    }
  });
}
