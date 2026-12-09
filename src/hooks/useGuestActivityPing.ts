import { useEffect } from "react";
import { useMutation } from "convex/react";
import { useLocation } from "react-router";

import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";

/* Signal d'activité d'un INVITÉ — alimente `users.lastSeenAt` côté serveur.

   Pourquoi un hook à part : le champ doit refléter une activité réelle
   (ouvrir l'app, naviguer, revenir sur l'onglet), pas chaque rendu React.
   Double limitation :
   - client : au plus une requête par minute (`CLIENT_PING_INTERVAL_MS`) ;
   - serveur : au plus une écriture par heure, et uniquement pour un compte
     `isAnonymous === true` (voir `guestCleanup.touchActivity`).

   Un compte e-mail ne déclenche AUCUNE requête : le hook sort avant tout
   appel. Une page publique sans session ne peut pas écrire. */

const CLIENT_PING_INTERVAL_MS = 60_000;

let lastPingAt = 0;

export function useGuestActivityPing(): void {
  const { user } = useAuth();
  const isGuest = user?.isAnonymous === true;
  const touchActivity = useMutation(api.users.touchActivity);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isGuest) return;

    const ping = () => {
      const now = Date.now();
      if (now - lastPingAt < CLIENT_PING_INTERVAL_MS) return;
      lastPingAt = now;
      // Un signal d'activité ne doit jamais casser la navigation.
      void touchActivity({}).catch(() => undefined);
    };

    ping();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isGuest, pathname, touchActivity]);
}
