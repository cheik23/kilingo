/* Fixture du banc « minuteur Atlas » : garde-fous réseau identiques à
   `fixtures.ts`, plus un contrôle du WebSocket Convex.

   Le transport réel est conservé (`connectToServer`) ; on ne fait que
   RETENIR les réponses d'action pour simuler un fournisseur lent, sans
   toucher au protocole ni au backend. Toute trame retenue est ensuite
   délivrée telle quelle : l'application voit une vraie réponse Convex. */

import { test as base, expect } from "@playwright/test";

import {
  BYPASS_SECRET,
  FORBIDDEN_HOSTS,
  PREVIEW_CONVEX_HOST,
  PREVIEW_ORIGIN,
} from "./target";

export type TimerKit = {
  /** Trames page → serveur contenant `lookupDynamic` (une par tentative). */
  actions: string[];
  /** Dernières trames serveur → page, pour diagnostic. */
  seen: string[];
  /** Réponses d'action retenues (non encore délivrées). */
  held: string[];
  /** Retenir les réponses d'action tant que vrai. */
  hold: boolean;
  /** Délivre toutes les trames retenues ; renvoie leur nombre. */
  release: () => number;
  /** Délivre uniquement la plus ancienne trame retenue ; renvoie son nombre. */
  releaseOne: () => number;
  /** Violations réseau (hôte interdit, backend inattendu). */
  violations: string[];
  consoleErrors: string[];
  pageErrors: string[];
  convexHosts: Set<string>;
};

export const test = base.extend<{ kit: TimerKit }>({
  kit: async ({ context, page }, use) => {
    const kit: TimerKit = {
      actions: [],
      seen: [],
      held: [],
      hold: false,
      release: () => 0,
      releaseOne: () => 0,
      violations: [],
      consoleErrors: [],
      pageErrors: [],
      convexHosts: new Set(),
    };

    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (FORBIDDEN_HOSTS.has(url.hostname)) {
        kit.violations.push(`requête interdite vers ${url.hostname}${url.pathname}`);
        return route.abort("blockedbyclient");
      }
      if (url.origin !== PREVIEW_ORIGIN || !BYPASS_SECRET) {
        return route.continue();
      }
      const headers: Record<string, string> = {
        ...route.request().headers(),
        "x-vercel-protection-bypass": BYPASS_SECRET,
      };
      if (route.request().isNavigationRequest()) {
        headers["x-vercel-set-bypass-cookie"] = "true";
      }
      return route.continue({ headers });
    });

    await context.routeWebSocket(/\.convex\.cloud/, (route) => {
      const host = new URL(route.url()).hostname;
      kit.convexHosts.add(host);
      if (host !== PREVIEW_CONVEX_HOST) {
        kit.violations.push(`WebSocket Convex non autorisé : ${host}`);
        void route.close();
        return;
      }
      const server = route.connectToServer();
      const deliver = (frames: string[]): number => {
        let sent = 0;
        for (const frame of frames) {
          try {
            server.send(frame);
            sent += 1;
          } catch {
            // Socket fermé après une navigation : la trame n'a plus de
            // destinataire, exactement comme une réponse tardive réelle.
          }
        }
        return sent;
      };
      kit.release = () => deliver(kit.held.splice(0));
      kit.releaseOne = () => deliver(kit.held.splice(0, 1));
      route.onMessage((message) => {
        const frame = typeof message === "string" ? message : message.toString();
        if (frame.includes("lookupDynamic")) {
          kit.actions.push(frame);
          kit.hold = true;
        }
        server.send(frame);
      });
      server.onMessage((message) => {
        const frame = typeof message === "string" ? message : message.toString();
        kit.seen.push(frame.slice(0, 400));
        if (kit.seen.length > 200) kit.seen.shift();
        if (kit.hold && frame.includes("ActionResponse")) {
          kit.held.push(frame);
          return;
        }
        route.send(frame);
      });
    });

    page.on("console", (message) => {
      if (message.type() === "error") kit.consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => kit.pageErrors.push(error.message));

    await use(kit);
  },
});

export { expect };
