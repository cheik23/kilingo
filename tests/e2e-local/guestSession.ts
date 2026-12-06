import { expect, type Page } from "@playwright/test";

/**
 * Ouvre une session INVITÉE réelle (fournisseur anonyme) et traverse
 * l'onboarding. Aucun e-mail n'est envoyé, aucune clé externe n'est requise.
 *
 * Le pseudo est unique par appel : deux contextes navigateur distincts
 * représentent deux identités réellement séparées côté backend.
 */
/**
 * Première ouverture : la langue d'interface est demandée dans une modale
 * AVANT toute action. Tant qu'elle est ouverte, le reste de la page est
 * inerte (comportement Radix) : un test qui clique « Continuer en invité »
 * sans la fermer attend indéfiniment. Ce n'est pas un défaut produit — la
 * question est la première étape demandée — mais chaque parcours doit la
 * traverser explicitement.
 */
export async function dismissInterfaceLanguageGate(page: Page): Promise<void> {
  // La porte est identifiable par sa liste de langues, pas par ses libellés :
  // ceux-ci changent avec `ui_lang` (« Later », « Plus tard », « Später »…).
  const gate = page
    .getByRole("dialog")
    .filter({ has: page.getByRole("listbox") })
    .first();
  const visible = await gate
    .waitFor({ state: "visible", timeout: 2_500 })
    .then(() => true)
    .catch(() => false);
  if (!visible) return;
  // Échap ferme la modale sans dépendre de la langue et déclenche le même
  // enregistrement du choix courant que « Plus tard ».
  await page.keyboard.press("Escape");
  const closed = await expect(gate)
    .toBeHidden({ timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (!closed) {
    // Repli borné à la porte elle-même : ne jamais cliquer la fermeture
    // d'un autre dialogue qui se serait ouvert entre-temps.
    await gate
      .locator('[data-slot="dialog-close"]')
      .first()
      .click()
      .catch(() => undefined);
  }
  await expect(gate).toBeHidden({ timeout: 15_000 }).catch(() => undefined);
}

export async function openGuest(
  page: Page,
  nickname = `Invite${Date.now().toString(36).slice(-5)}`,
): Promise<string> {
  await page.goto("/auth", { waitUntil: "domcontentloaded" });
  await dismissInterfaceLanguageGate(page);
  await page.getByRole("button", { name: /Continuer en invité/i }).click();
  await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 45_000 });
  await completeOnboardingIfAsked(page);
  await completeNicknameIfAsked(page, nickname);
  // La session existe dès l'URL, mais l'écran applicatif peut encore être
  // en train de charger ses queries. Attendre un titre évite qu'un test
  // navigue juste après le clic et mesure un écran transitoire.
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
  return nickname;
}

/** Onboarding initial : focus de langue puis « premier jour ». */
export async function completeOnboardingIfAsked(page: Page): Promise<void> {
  const focus = page.getByRole("heading", { name: /Choisis ton focus/i });
  const shown = await focus
    .waitFor({ state: "visible", timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;

  await page.getByRole("button", { name: /Anglais/i }).first().click();
  await page.getByRole("button", { name: /^Continuer/ }).click();
  await page.getByRole("button", { name: /Lancer mon premier jour/i }).click();
  await expect(focus).toBeHidden({ timeout: 30_000 });
}

/** Modale de pseudo : affichée tant que `displayName` est vide. */
export async function completeNicknameIfAsked(
  page: Page,
  nickname: string,
): Promise<void> {
  const dialog = page.getByRole("dialog", {
    name: /Comment tu veux qu'on te nomme/i,
  });
  const shown = await dialog
    .waitFor({ state: "visible", timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return;
  await dialog.getByRole("textbox").fill(nickname);
  await page.getByRole("button", { name: /Valider mon pseudo/i }).click();
  await expect(dialog).toBeHidden({ timeout: 30_000 });
}

/** Jeton de rafraîchissement présent = session persistée (jamais journalisé). */
export async function hasRefreshToken(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) =>
      name.toLowerCase().includes("refreshtoken"),
    );
    return Boolean(key && localStorage.getItem(key));
  });
}
