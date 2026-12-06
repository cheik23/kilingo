/* ═══════════════════════════════════════════════════════════════════════
   PROFIL, PRÉFÉRENCES ET ISOLATION — navigateur réel, invité réel.

   Ce parcours comble le trou du rapport précédent : le profil n'était
   vérifié que par API. Ici, tout passe par l'interface et par le backend
   Development, sans e-mail ni clé externe.

   Couvert :
     · affichage du profil et du pseudo d'onboarding ;
     · modification du pseudo, validation locale 3–20 et persistance après
       actualisation (l'échec réseau n'est pas simulé ici : Convex utilise
       un WebSocket que `page.route` n'intercepte pas) ;
     · objectif quotidien modifié puis relu après actualisation ;
     · préférences de traduction et lecture automatique persistées ;
     · changement de focus de langue (désélection puis choix) ;
     · isolation : un second invité ne voit ni le pseudo, ni les
       préférences, ni l'objectif du premier.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import {
  hasRefreshToken,
  openGuest,
} from "./guestSession";

test("profil : édition du pseudo, préférences persistées et isolation", async ({
  page,
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours profil exécuté une fois (largeur 1280)",
  );
  test.setTimeout(180_000);

  const first = `Profil${Date.now().toString(36).slice(-5)}`;
  await openGuest(page, first);
  expect(await hasRefreshToken(page)).toBe(true);

  /* 1 — Profil : identité et onglet dédié */
  await page.goto("/app/space?tab=profile", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Ton profil linguistique" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(first, { exact: true }).first()).toBeVisible();

  /* 2 — Validation locale : 2 caractères refusés, aucun appel réseau */
  await page.getByRole("button", { name: "Modifier le nom" }).click();
  const nameInput = page.locator("#profile-display-name");
  await nameInput.fill("ab");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(/3 et 20 caractères/);
  await expect(page.getByText(first, { exact: true }).first()).toBeVisible();

  /* 3 — Sauvegarde réelle puis persistance après actualisation */
  const renamed = `Nom${Date.now().toString(36).slice(-5)}`;
  await nameInput.fill(renamed);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("alert")).toBeHidden({ timeout: 20_000 });
  await expect(page.getByText(renamed, { exact: true }).first()).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(renamed, { exact: true }).first()).toBeVisible({
    timeout: 30_000,
  });

  /* 5 — Objectif quotidien : modification puis relecture après reload */
  await page.goto("/app/space", { waitUntil: "domcontentloaded" });
  const goal20 = page.getByRole("button", { name: "Objectif 20 minutes" });
  await expect(goal20).toBeVisible({ timeout: 30_000 });
  await goal20.click();
  await expect(
    page.getByRole("img", { name: /Objectif : \d+ minutes sur 20/ }),
  ).toBeVisible({ timeout: 20_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("img", { name: /Objectif : \d+ minutes sur 20/ }),
  ).toBeVisible({ timeout: 30_000 });

  /* 6 — Préférences : langue de traduction + lecture automatique */
  await page.goto("/app/settings", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Paramètres" })).toBeVisible({
    timeout: 30_000,
  });
  const translation = page.getByLabel("Langue de traduction");
  await translation.selectOption("es");
  await expect(page.getByText("Préférences enregistrées ✓")).toBeVisible({
    timeout: 20_000,
  });
  const autoplay = page.getByLabel(/Lecture automatique/);
  const wasChecked = await autoplay.isChecked();
  await autoplay.click();
  await expect(autoplay).toBeChecked({ checked: !wasChecked });
  await expect(page.getByText("Préférences enregistrées ✓")).toBeVisible({
    timeout: 20_000,
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Langue de traduction")).toHaveValue("es", {
    timeout: 30_000,
  });
  await expect(page.getByLabel(/Lecture automatique/)).toBeChecked({
    checked: !wasChecked,
  });

  /* 7 — Focus : retirer l'anglais puis choisir l'espagnol (plafond gratuit
     respecté : une langue active, aucun remplacement silencieux). */
  await page.goto("/app", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Changer de focus/ }).click();
  const dialog = page.getByRole("dialog", { name: "Changer de focus" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Anglais/ }).click();
  await dialog.getByRole("button", { name: /Espagnol/ }).click();
  await dialog.getByRole("button", { name: "Confirmer" }).click();
  await expect(dialog).toBeHidden({ timeout: 25_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: /Changer de focus/ }),
  ).toContainText(/Espagnol/i, { timeout: 30_000 });

  /* 8 — Isolation : un second invité part de ses propres valeurs */
  const secondContext = await browser.newContext();
  const secondPage = await secondContext.newPage();
  const second = `Autre${Date.now().toString(36).slice(-5)}`;
  await openGuest(secondPage, second);
  await secondPage.goto("/app/space?tab=profile", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    secondPage.getByText(second, { exact: true }).first(),
  ).toBeVisible({ timeout: 30_000 });
  await expect(secondPage.getByText(renamed, { exact: true })).toHaveCount(0);

  await secondPage.goto("/app/settings", { waitUntil: "domcontentloaded" });
  await expect(
    secondPage.getByLabel("Langue de traduction"),
  ).toHaveValue("fr", { timeout: 30_000 });
  await secondPage.goto("/app/space", { waitUntil: "domcontentloaded" });
  await expect(
    secondPage.getByRole("img", { name: /Objectif : \d+ minutes sur 10/ }),
  ).toBeVisible({ timeout: 30_000 });

  await secondContext.close();
});
