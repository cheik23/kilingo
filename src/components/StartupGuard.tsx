import { useEffect, useState, type ReactNode } from "react";
import { useConvexConnectionState } from "convex/react";
import { useAuth } from "@/hooks/use-auth";
import { BootScreen } from "@/components/BootScreen";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════════
   GARDE DE DÉMARRAGE — l'auth ne peut plus tourner à vide indéfiniment

   `useAuth()` expose `isLoading = isAuthLoading || user === undefined`.
   Si le backend répond mais que `users.currentUser` reste en attente
   (requête serveur bloquée, réveil de fonctionnalité, incident réseau
   partiel), l'ancien `RequireAuth` affichait un spinner sans fin — et
   l'écran n'avait plus aucune issue. Cette garde borne l'attente :

     · avant 15 s : rien n'est masqué, l'application se monte normalement ;
     · après 15 s sans fin de chargement : BootScreen récupérable
       (Réessayer / vider le cache / accueil), avec l'état de connexion
       résumé SANS aucun secret.

   Elle n'interrompt jamais une session déjà restaurée (`isLoading` faux).
   ═══════════════════════════════════════════════════════════════════════ */

const AUTH_BOOT_TIMEOUT_MS = 15_000;

export function StartupGuard({ children }: { children: ReactNode }) {
  const { isLoading } = useAuth();
  const connection = useConvexConnectionState();
  const [timedOut, setTimedOut] = useState(false);

  /* Un minuteur PAR épisode de chargement : tant que `isLoading` est vrai,
     l'alerte peut se déclencher ; dès qu'il passe à faux, le minuteur est
     annulé ET l'alerte retombe (pas de faux négatif si la connexion a
     simplement été lente). Plus d'état à resynchroniser après coup. */
  useEffect(() => {
    if (!isLoading) return;
    const id = window.setTimeout(() => setTimedOut(true), AUTH_BOOT_TIMEOUT_MS);
    return () => {
      window.clearTimeout(id);
      setTimedOut(false);
    };
  }, [isLoading]);

  if (timedOut && isLoading) {
    const connectionLabel = connection.isWebSocketConnected
      ? "connecté, réponse du profil en attente"
      : connection.hasEverConnected
        ? "connexion interrompue"
        : "connexion au serveur non établie";
    return (
      <BootScreen
        label={tx("Restauration de ta session…")}
        detail={`Le serveur répond (${connectionLabel}), mais le profil n'a pas encore été chargé.`}
        timeoutMs={0}
        compact
      />
    );
  }

  return <>{children}</>;
}
