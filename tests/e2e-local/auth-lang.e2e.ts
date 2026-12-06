/* Choix de langue à la première ouverture → la connexion suit réellement.

   Défaut corrigé : /auth restait entièrement français quelle que soit la
   langue choisie. Ce parcours choisit l'anglais dans la porte, vérifie le
   titre et le bouton, recharge la page, et vérifie que le choix persiste.
   Aucune dépendance externe : ni OTP, ni fournisseur. */

import { expect, test } from "@playwright/test";

test("langue d'interface : choisir l'anglais traduit la connexion et persiste", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours de langue : une seule largeur suffit",
  );

  await page.goto("/auth", { waitUntil: "domcontentloaded" });
  const gate = page
    .getByRole("dialog")
    .filter({ has: page.getByRole("listbox") })
    .first();
  await expect(gate).toBeVisible({ timeout: 10_000 });

  await gate.getByRole("option", { name: /English/i }).click();
  await gate
    .getByRole("button", { name: /Utiliser cette langue|Use this language/i })
    .click();
  await expect(gate).toBeHidden({ timeout: 15_000 });

  await expect(
    page.getByRole("heading", { name: "Step into the movement" }),
  ).toBeVisible({ timeout: 10_000 });
  await expect(
    page.getByRole("button", { name: "Send my code" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue as guest" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Back to home/i }),
  ).toBeVisible();

  // Persistance : pas de nouvelle porte, pas de retour au français.
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Step into the movement" }),
  ).toBeVisible({ timeout: 10_000 });
  await expect(gate).toBeHidden();
});
