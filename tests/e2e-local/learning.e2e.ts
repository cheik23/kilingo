/* ═══════════════════════════════════════════════════════════════════════
   PARCOURS D'APPRENTISSAGE — navigateur réel, données Development réelles.

   Une seule identité invitée, aucun e-mail, aucune clé externe. Les
   assertions portent sur des effets observables :
     · recherche d'expressions et consultation d'une fiche (sens affiché) ;
     · favori ajouté puis retrouvé APRÈS actualisation ;
     · carte ajoutée à la mémoire, tirage quotidien, révision « Acquis »,
       progression enregistrée et carte retirée de la file après reload ;
     · leçon quiz complète : 5 questions répondues, feedback serveur visible
       à chaque question (bonne réponse ou correction), résultat et XP.

   Le plafond de 10 nouvelles cartes/jour est prouvé séparément dans
   `tests/srs.integration.test.ts` (base isolée, 12 cartes éligibles) : le
   fabriquer ici exigerait 11 ajouts manuels et rendrait le test fragile.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import { openGuest } from "./guestSession";

test("apprentissage : recherche, fiche, favori, mémoire, révision et quiz", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours apprentissage exécuté une fois (largeur 1280)",
  );
  test.setTimeout(240_000);

  await openGuest(page);

  /* 1 — Recherche réelle dans la base complète */
  await page.goto("/app/discover", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Mode découverte" }),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Base complète" }).click();
  const search = page.getByPlaceholder(
    "Chercher une expression, un sens, une région…",
  );
  await search.fill("US");
  const firstCard = page.locator(".ln-stagger-item").first();
  await expect(firstCard).toBeVisible({ timeout: 30_000 });
  const expression = (
    await firstCard.locator("p.font-display").first().innerText()
  ).trim();
  expect(expression.length).toBeGreaterThan(0);

  /* 2 — Fiche : le sens est consultable sans navigation supplémentaire */
  const meaning = await firstCard.locator("p.text-sm.text-ink-2").first().innerText();
  expect(meaning.trim().length).toBeGreaterThan(0);

  /* 3 — Favori : ajout réel, puis relecture après actualisation */
  await firstCard.getByRole("button", { name: "Ajouter aux favoris" }).click();
  await expect(
    firstCard.getByRole("button", { name: "Retirer des favoris" }),
  ).toBeVisible({ timeout: 20_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Base complète" }).click();
  await page
    .getByPlaceholder("Chercher une expression, un sens, une région…")
    .fill("US");
  const reloadedCard = page
    .locator(".ln-stagger-item")
    .filter({ hasText: expression })
    .first();
  await expect(
    reloadedCard.getByRole("button", { name: "Retirer des favoris" }),
  ).toBeVisible({ timeout: 30_000 });

  /* 4 — Ajout à la mémoire (SRS) depuis la fiche */
  await reloadedCard.getByRole("button", { name: "Apprendre" }).click();
  await expect(page.getByText(/ajouté à ta mémoire/)).toBeVisible({
    timeout: 20_000,
  });

  /* 5 — La carte est dans Ma mémoire */
  await page.goto("/app/memory", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Tout ce que tu as mémorisé" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(expression, { exact: false }).first()).toBeVisible();

  /* 6 — Révision : tirage quotidien, révélation, validation */
  await page.getByRole("button", { name: "Réviser maintenant" }).click();
  await expect(
    page.getByRole("heading", { name: "Session de révision" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(expression, { exact: false }).first()).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Révéler", exact: true }).click();
  await expect(page.getByText(meaning.trim(), { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: /Acquis/ }).click();
  await expect(
    page.getByText(/carte\(s\) consolidée\(s\)|Session enregistrée/),
  ).toBeVisible({ timeout: 30_000 });

  /* 7 — Persistance : la carte revue n'est plus due après actualisation */
  await page.goto("/app/memory", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Réviser maintenant" }).click();
  await expect(page.getByText("Rien à réviser")).toBeVisible({
    timeout: 30_000,
  });

  /* 8 — Leçon quiz : 5 questions réellement servies et validées */
  await page.goto("/app/quiz", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Anglais/ }).click();
  await expect(page.getByText("1/5")).toBeVisible({ timeout: 45_000 });

  for (let question = 1; question <= 5; question += 1) {
    await expect(page.getByText(`${question}/5`)).toBeVisible({
      timeout: 30_000,
    });
    await page
      .locator(".mt-6.grid")
      .first()
      .locator("button")
      .first()
      .click();
    // Le serveur révèle la bonne réponse APRÈS le clic : le feedback vert
    // (+XP) ou rouge (correction) doit apparaître, et la bonne option être
    // surlignée. Sans cette assertion, cinq clics suffisaient à « passer »
    // même si aucune réponse n'était évaluée.
    await expect(
      page.locator("p.text-sm.text-emerald-400, p.text-sm.text-red-400").first(),
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      page.locator('button[class*="border-emerald-400"]').first(),
    ).toBeVisible({ timeout: 10_000 });
    // Le feedback reste 2 s avant la question suivante ; on attend le
    // compteur suivant plutôt qu'un délai fixe.
    if (question < 5) {
      await expect(page.getByText(`${question + 1}/5`)).toBeVisible({
        timeout: 20_000,
      });
    }
  }

  await expect(page.locator("p.font-display.text-5xl")).toHaveText(/[0-5]\/5/, {
    timeout: 30_000,
  });
  await expect(page.locator("p.font-display.text-2xl.text-gold")).toHaveText(
    /^\+\d+ XP$/,
  );
});
