/* ═══════════════════════════════════════════════════════════════════════
   INVITATIONS — deux identités invitées réelles, backend Development.

   Ce que ce parcours prouve, sans e-mail :
     · le lien d'invitation est réellement généré pour le compte invité ;
     · un second compte qui ouvre ce lien est rattaché au parrain et
       apparaît dans sa liste APRÈS actualisation ;
     · un code invalide ne crée aucun filleul et ne casse pas la connexion ;
     · chaque compte ne voit que ses propres filleuls.

   Limite explicite : le produit n'a PAS d'expiration d'invitation (le code
   est l'identifiant du compte). Ce scénario ne peut donc pas prouver une
   expiration qui n'existe pas ; la règle est documentée dans le rapport et
   `docs/recette-preview.md`.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import {
  completeNicknameIfAsked,
  completeOnboardingIfAsked,
  dismissInterfaceLanguageGate,
  openGuest,
} from "./guestSession";

test("invitations : lien réel, filleul rattaché, code invalide et isolation", async ({
  page,
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours invitations exécuté une fois (largeur 1280)",
  );
  test.setTimeout(240_000);

  /* 1 — Le parrain ouvre son lien */
  await openGuest(page, `Parrain${Date.now().toString(36).slice(-4)}`);
  await page.goto("/app/invite", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Invite ta chaîne" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByAltText("QR code d'invitation")).toBeVisible({
    timeout: 30_000,
  });

  const linkField = page.locator("input[readonly]").first();
  // La query `getMyReferrals` peut résoudre APRÈS le premier rendu : le champ
  // affiche d'abord un lien sans code. On attend le vrai code (32 car.).
  await expect
    .poll(() => linkField.inputValue(), { timeout: 30_000 })
    .toMatch(/\/invite\?ref=[a-z0-9]{32}$/);
  const inviteUrl = await linkField.inputValue();
  const ref = new URL(inviteUrl).searchParams.get("ref");
  expect(ref, "lien d'invitation sans code ref").toBeTruthy();
  expect(ref!.length).toBe(32);
  await expect(page.getByText("Personne pour l'instant. Partage ton lien.")).toBeVisible();

  /* 2 — Un second invité arrive PAR le lien, sur ce build local (pas sur le
     domaine de production contenu dans le lien partageable). */
  const inviteeContext = await browser.newContext();
  const inviteePage = await inviteeContext.newPage();
  const inviteeName = `Filleul${Date.now().toString(36).slice(-4)}`;
  await inviteePage.goto(`/invite?ref=${encodeURIComponent(ref!)}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(inviteePage).toHaveURL(/\/auth\?/, { timeout: 30_000 });
  await dismissInterfaceLanguageGate(inviteePage);
  await inviteePage.getByRole("button", { name: /Continuer en invité/i }).click();
  await expect(inviteePage).toHaveURL(/\/app\/invite/, { timeout: 45_000 });
  await completeOnboardingIfAsked(inviteePage);
  await completeNicknameIfAsked(inviteePage, inviteeName);

  /* 3 — Le parrain voit le filleul après actualisation (persisté en base) */
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(inviteeName, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("Amis invités", { exact: true })).toBeVisible();

  /* 4 — Le filleul ne voit pas les filleuls du parrain (isolation) */
  await inviteePage.goto("/app/invite", { waitUntil: "domcontentloaded" });
  await expect(inviteePage.getByText("Personne pour l'instant. Partage ton lien.")).toBeVisible();
  const inviteeField = inviteePage.locator("input[readonly]").first();
  await expect
    .poll(() => inviteeField.inputValue(), { timeout: 30_000 })
    .toMatch(/\/invite\?ref=[a-z0-9]{32}$/);
  const inviteeLink = await inviteeField.inputValue();
  expect(new URL(inviteeLink).searchParams.get("ref")).not.toBe(ref);
  await inviteeContext.close();

  /* 5 — Code invalide : la connexion aboutit, aucun filleul n'est ajouté */
  const invalidContext = await browser.newContext();
  const invalidPage = await invalidContext.newPage();
  await invalidPage.goto("/invite?ref=inv4lideCodeQuiNExistePas000", {
    waitUntil: "domcontentloaded",
  });
  await expect(invalidPage).toHaveURL(/\/auth\?/, { timeout: 30_000 });
  await dismissInterfaceLanguageGate(invalidPage);
  await invalidPage.getByRole("button", { name: /Continuer en invité/i }).click();
  await expect(invalidPage).toHaveURL(/\/app\/invite/, { timeout: 45_000 });
  await completeOnboardingIfAsked(invalidPage);
  await completeNicknameIfAsked(
    invalidPage,
    `Invalide${Date.now().toString(36).slice(-4)}`,
  );

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(inviteeName, { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Invalide[A-Za-z0-9]{4}/),
  ).toHaveCount(0);
  await invalidContext.close();
});
