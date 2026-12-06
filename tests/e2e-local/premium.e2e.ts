/* ═══════════════════════════════════════════════════════════════════════
   PREMIUM & PAIEMENT — état réel, sans transaction.

   Ce parcours n'active aucun abonnement et n'appelle aucun prestataire de
   paiement. Il vérifie :
     · un compte invité est bien gratuit (aucun abonnement, `isPremium` faux) ;
     · la configuration du prestataire est absente et le diagnostic le dit
       (`hasApiKey` / `hasWebhookSecret` faux) ;
     · le webhook refuse une requête NON SIGNÉE (503 sans secret, ou 401
       si un secret existe) : aucune activation ne peut être forgée ;
     · l'action de checkout répond proprement « non configuré » quand la clé
       manque, au lieu de lever.

   DÉPENDANCES EXTERNES : `LEMONSQUEEZY_API_KEY` et
   `LEMONSQUEEZY_WEBHOOK_SECRET`. Aucune valeur n'est inventée ; le jour où
   elles existent, ce test signalera que la config a changé, et la recette
   Sandbox documentée prendra le relais.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import { openGuest } from "./guestSession";

const CONVEX_URL = "https://whimsical-kookabura-560.eu-west-1.convex.cloud";
/** Les routes HTTP Convex vivent sur `.convex.site`, pas sur `.cloud`. */
const CONVEX_SITE_URL =
  "https://whimsical-kookabura-560.eu-west-1.convex.site";

test("premium : gratuité réelle, configuration absente et webhook non signé", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours premium exécuté une fois (largeur 1280)",
  );
  test.setTimeout(120_000);

  await openGuest(page);

  const state = await page.evaluate(async (url) => {
    const key = Object.keys(localStorage).find((name) =>
      name.startsWith("__convexAuthJWT_"),
    );
    const token = key ? localStorage.getItem(key) : null;
    if (!token) throw new Error("jeton d'accès absent");
    const call = async (path: string, args: Record<string, unknown>) => {
      const response = await fetch(`${url}/api/query`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ path, args, format: "json" }),
      });
      return (await response.json()) as { value?: unknown };
    };
    const premium = await call("subscriptions:getMyPremiumStatus", {});
    const subs = await call("subscriptions:getMySubscriptions", {});
    return { premium: premium.value, subs: subs.value };
  }, CONVEX_URL);

  expect(state.premium).toMatchObject({
    isPremium: false,
    hasSubscription: false,
    status: null,
  });
  expect(state.subs).toEqual([]);

  /* Diagnostic : aucune clé prestataire sur ce déploiement Development. */
  const configured = await page.evaluate(async (url) => {
    const key = Object.keys(localStorage).find((name) =>
      name.startsWith("__convexAuthJWT_"),
    );
    const token = key ? localStorage.getItem(key) : null;
    if (!token) throw new Error("jeton d'accès absent");
    const response = await fetch(`${url}/api/action`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        path: "lemonsqueezy:inspectProvider",
        args: {},
        format: "json",
      }),
    });
    const body = (await response.json()) as {
      value?: { hasApiKey: boolean; hasWebhookSecret: boolean; ok: boolean };
    };
    return body.value;
  }, CONVEX_URL);
  expect(configured?.hasApiKey, "LEMONSQUEEZY_API_KEY est configurée : le test doit être revu").toBe(false);
  expect(configured?.hasWebhookSecret).toBe(false);

  /* Checkout : refus explicite, pas d'exception ni de redirection. */
  const checkout = await page.evaluate(async (url) => {
    const key = Object.keys(localStorage).find((name) =>
      name.startsWith("__convexAuthJWT_"),
    );
    const token = key ? localStorage.getItem(key) : null;
    if (!token) throw new Error("jeton d'accès absent");
    const response = await fetch(`${url}/api/action`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        path: "lemonsqueezy:createCheckoutSession",
        args: { origin: "http://127.0.0.1:4173" },
        format: "json",
      }),
    });
    const body = (await response.json()) as {
      value?: { ok: boolean; reason?: string; url?: string };
    };
    return body.value;
  }, CONVEX_URL);
  expect(checkout?.ok).toBe(false);
  expect(checkout?.reason).toBe("not_configured");
  expect(checkout?.url).toBeUndefined();

  /* Webhook public : une charge non signée est refusée avant toute écriture. */
  const unsigned = await page.request.post(`${CONVEX_SITE_URL}/lemonsqueezy/webhook`, {
    data: {
      meta: { event_name: "subscription_created" },
      data: { type: "subscriptions", id: "forged", attributes: { status: "active" } },
    },
  });
  expect([401, 503]).toContain(unsigned.status());
  const body = (await unsigned.json()) as { ok?: boolean; result?: string };
  expect(body.ok).toBe(false);
  expect(["no_secret", "missing_signature"]).toContain(body.result);
});
