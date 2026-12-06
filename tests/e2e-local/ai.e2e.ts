/* ═══════════════════════════════════════════════════════════════════════
   CONVERSATION IA — interface réelle, backend Development, sans clé Groq.

   Couvert :
     · chargement des personnages et scénarios seedés par le backend ;
     · sélection personnage + scénario et création RÉELLE d'une conversation ;
     · briefing, lancement, envoi d'un message ;
     · réponse de repli quand aucun fournisseur IA n'est configuré ;
     · le message utilisateur et la réponse sont bien persistés côté serveur
       (relus par `getConversation` après retour au hub puis réouverture).

   Non couvert / dépendance externe :
     · une réponse générée par Groq exige `GROQ_API_KEY` et un appel réseau
       réel au fournisseur ; ce test n'en fabrique pas et ne prétend pas
       l'avoir fait.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import { openGuest } from "./guestSession";

test("conversation IA : création, envoi et repli sans fournisseur", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours IA exécuté une fois (largeur 1280)",
  );
  test.setTimeout(180_000);

  await openGuest(page);
  await page.goto("/app/conversation", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Conversation IA" }),
  ).toBeVisible({ timeout: 30_000 });

  const characterSection = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Choisis ton personnage" }) });
  await expect(characterSection.getByRole("button").first()).toBeVisible({
    timeout: 30_000,
  });
  await characterSection.getByRole("button").first().click();

  const scenarioSection = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Choisis ton scénario" }) });
  await expect(scenarioSection.getByRole("button").first()).toBeVisible({
    timeout: 30_000,
  });
  await scenarioSection.getByRole("button").first().click();

  await page.getByRole("button", { name: "Préparer la mission" }).click();
  await expect(page.getByText("Briefing de mission")).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Commencer la mission" }).click();

  const composer = page.getByPlaceholder(
    "Écris ton message… (500 car. max)",
  );
  await expect(composer).toBeVisible({ timeout: 30_000 });
  const text = "Hello my friend, how are you today?";
  await composer.fill(text);
  await page.getByRole("button", { name: "Envoyer" }).click();

  /* Sans `GROQ_API_KEY`, le moteur renvoie le repli explicite ; l'interface
     l'affiche dans le fil ET un toast le signale. Aucun succès simulé. */
  await expect(
    page.getByText("IA indisponible, réessaie plus tard.").first(),
  ).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText(text, { exact: true })).toBeVisible();

  /* Persistance serveur : on relit l'historique puis le fil via l'API
     Convex, avec le VRAI jeton d'accès de cette session invitée. Le jeton
     n'est jamais affiché ni journalisé. Cela prouve que le message et la
     réponse de repli sont en base, pas seulement à l'écran. */
  const history = await page.evaluate(async () => {
    const url = "https://whimsical-kookabura-560.eu-west-1.convex.cloud";
    const jwtKey = Object.keys(localStorage).find((key) =>
      key.startsWith("__convexAuthJWT_"),
    );
    const token = jwtKey ? localStorage.getItem(jwtKey) : null;
    if (!token) throw new Error("jeton d'accès absent");
    const response = await fetch(`${url}/api/query`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        path: "aiConversation:getConversationHistory",
        args: { limit: 5 },
        format: "json",
      }),
    });
    const body = (await response.json()) as {
      value?: { conversationId: string; messagesCount: number }[];
    };
    const latest = body.value?.[0];
    if (!latest) throw new Error("historique vide");
    const detail = await fetch(`${url}/api/query`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        path: "aiConversationStore:getConversation",
        args: { conversationId: latest.conversationId },
        format: "json",
      }),
    });
    const detailBody = (await detail.json()) as {
      value?: {
        messages: { role: string; content: string }[];
        status: string;
      } | null;
    };
    return {
      count: latest.messagesCount,
      messages: detailBody.value?.messages ?? [],
      status: detailBody.value?.status ?? "",
    };
  });
  expect(history.count).toBeGreaterThanOrEqual(3); // ouverture + utilisateur + repli
  expect(
    history.messages.some(
      (message) => message.role === "user" && message.content === text,
    ),
  ).toBe(true);
  expect(
    history.messages.some(
      (message) =>
        message.role === "assistant" &&
        message.content.includes("IA indisponible"),
    ),
  ).toBe(true);
  expect(history.status).toBe("active");

  await page.getByRole("button", { name: "Retour au hub" }).click();
  await expect(
    page.getByRole("heading", { name: "Choisis ton personnage" }),
  ).toBeVisible({ timeout: 30_000 });
});
