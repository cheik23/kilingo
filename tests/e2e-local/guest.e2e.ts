import { expect, test, type Page } from "@playwright/test";

/**
 * Parcours invité réel dans le navigateur.
 *
 * Le backend ciblé est celui du build local (`VITE_CONVEX_URL`), c'est-à-dire
 * le Development. Aucun email n'est envoyé : l'identité invitée est créée par
 * le fournisseur anonyme. La déconnexion est vérifiée sur ses deux effets :
 * l'interface repart déconnectée **et** le jeton de rafraîchissement est
 * refusé par le serveur (révocation réelle, pas seulement locale).
 */

const CONVEX_URL =
  process.env.PREVIEW_CONVEX_URL ??
  process.env.VITE_CONVEX_URL ??
  "https://whimsical-kookabura-560.eu-west-1.convex.cloud";

/** Premier lancement : le parcours réel passe par l'onboarding en 2 étapes. */
async function completeOnboardingIfAsked(page: Page): Promise<void> {
  const focus = page.getByRole("heading", { name: /Choisis ton focus/i });
  const shown = await focus
    .waitFor({ state: "visible", timeout: 12_000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;

  await page.getByRole("button", { name: /Anglais/i }).first().click();
  await page.getByRole("button", { name: /^Continuer/ }).click();
  await page.getByRole("button", { name: /Lancer mon premier jour/i }).click();
  await expect(focus).toBeHidden({ timeout: 30_000 });
}

async function completeNicknameIfAsked(page: Page): Promise<void> {
  const dialog = page.getByRole("dialog", {
    name: /Comment tu veux qu'on te nomme/i,
  });
  const shown = await dialog
    .waitFor({ state: "visible", timeout: 8_000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;
  await dialog.getByRole("textbox").fill(`Invite${Date.now().toString(36).slice(-4)}`);
  await page.getByRole("button", { name: /Valider mon pseudo/i }).click();
  await expect(dialog).toBeHidden({ timeout: 30_000 });
}

async function openGuestApp(page: Page): Promise<string> {
  await page.goto("/auth", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Continuer en invité/i }).click();
  await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 45_000 });
  await completeOnboardingIfAsked(page);
  await completeNicknameIfAsked(page);

  // Le jeton de rafraîchissement est la preuve que la session est persistée ;
  // il n'est jamais affiché ni journalisé.
  const refresh = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) =>
      name.toLowerCase().includes("refreshtoken"),
    );
    return key ? localStorage.getItem(key) : null;
  });
  expect(refresh, "jeton de rafraîchissement absent après connexion invitée").toBeTruthy();
  return refresh as string;
}

test("invité : accès, persistance, redémarrage et déconnexion révoquée", async ({
  page,
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours invité : exécuté une fois (largeur 1280)",
  );

  const refresh = await openGuestApp(page);

  /* 1 — Persistance après actualisation */
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 30_000 });

  /* 2 — Fermeture / réouverture : nouveau contexte avec le même stockage */
  const state = await page.context().storageState();
  const reopened = await browser.newContext({ storageState: state });
  const reopenedPage = await reopened.newPage();
  await reopenedPage.goto("/app", { waitUntil: "domcontentloaded" });
  await expect(reopenedPage).toHaveURL(/\/app(\/|$)/, { timeout: 30_000 });
  await reopened.close();

  /* 2bis — Le refresh fonctionne AVANT la déconnexion. Sans ce contrôle,
     un simple renommage de clé rendrait l'assertion d'après vraie sans
     qu'aucune révocation n'ait eu lieu. */
  const before = await page.request.post(`${CONVEX_URL}/api/action`, {
    data: {
      path: "auth:signIn",
      args: { refreshToken: refresh },
      format: "json",
    },
  });
  const beforeBody = await before.json();
  expect(
    beforeBody?.value?.tokens?.token,
    "le jeton de rafraîchissement ne fonctionnait pas avant la déconnexion",
  ).toBeTruthy();
  const rotated: string = beforeBody.value.tokens.refreshToken;
  expect(rotated, "refresh tourné absent").toBeTruthy();

  /* 3 — Déconnexion par l'interface */
  await page.getByRole("button", { name: "Menu du compte" }).click();
  await page.getByRole("menuitem", { name: /Sign Out|Se déconnecter/i }).click();
  // La redirection de déconnexion mène à l'accueil ou à /auth?returnTo=…
  await expect(page).toHaveURL(/\/(auth)?(\?.*)?$/, { timeout: 30_000 });

  // Les jetons du client sont effacés.
  const left = await page.evaluate(() =>
    Object.keys(localStorage).filter((name) =>
      name.toLowerCase().includes("convexauth"),
    ),
  );
  expect(left, "jetons d'authentification encore présents après déconnexion").toEqual([]);

  /* 4 — La révocation est côté serveur : le refresh ne rend plus de jeton */
  const response = await page.request.post(`${CONVEX_URL}/api/action`, {
    data: {
      path: "auth:signIn",
      args: { refreshToken: rotated },
      format: "json",
    },
  });
  const body = await response.json();
  expect(
    body?.value?.tokens ?? null,
    "le serveur a réémis une session après la déconnexion",
  ).toBeNull();

  /* 5 — Après rechargement, l'utilisateur reste déconnecté */
  await page.goto("/app", { waitUntil: "domcontentloaded" });
  await expect(page).not.toHaveURL(/\/app(\/|$)/, { timeout: 30_000 });
});
