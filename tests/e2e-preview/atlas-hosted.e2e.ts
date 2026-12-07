/* ATLAS sur la Preview hébergée — recette réelle du candidat.

   Couvre les six points demandés, sur le backend Convex de Preview :
     1. correction linguistique  — « comment ça vas » → « Comment ça va ? » ;
     2. explication              — sens réel de la fiche de référence ;
     3. contexte                 — explication contextuelle et avertissement ;
     4. traduction               — traduction naturelle vers la langue cible ;
     5. fallback                 — terme inconnu : refus honnête, sans invention ;
     6. absence d'invention      — aucune définition hors sujet (vodka/UD).

   Sans bypass Vercel, le test est ignoré AVANT toute navigation : aucun faux
   succès. Le fixture `net` interdit Production et garde le bypass sur
   l'origine Preview. */

import { openGuest } from "../e2e-local/guestSession";
import {
  expect,
  expectCleanNetwork,
  expectNoBrowserErrors,
  test,
} from "./fixtures";
import { BYPASS_SECRET } from "./target";

test.skip(
  !BYPASS_SECRET,
  "Bypass Vercel absent : la Preview hébergée n'est pas navigable",
);

test.describe.configure({ mode: "serial" });

async function atlasSearch(
  page: import("@playwright/test").Page,
  query: string,
): Promise<void> {
  const input = page.getByRole("textbox", { name: "Recherche" });
  await expect(input).toBeVisible({ timeout: 30_000 });
  await input.fill(query);
  await input.press("Enter");
}

test("Preview : Atlas corrige, explique, contextualise et traduit sans inventer", async ({
  page,
  net,
}) => {
  test.setTimeout(180_000);

  await openGuest(page, `Atlas${Date.now().toString(36).slice(-4)}`);
  await page.goto("/app/atlas", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });

  await atlasSearch(page, "comment ça vas");

  // 1. Correction assumée : la faute est montrée et corrigée, pas masquée.
  await expect(page.getByText("Expression corrigée")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("« Comment ça va ? »")).toBeVisible();

  // 2. Explication : le sens réel de la fiche, pas une définition détournée.
  await expect(page.getByText("Fiche vérifiée")).toBeVisible();
  await expect(
    page.getByText(/Formule française courante pour demander/),
  ).toBeVisible();

  // 3. Contexte : l'usage est expliqué, pas seulement traduit.
  await expect(page.getByText("Explication contextuelle")).toBeVisible();
  await expect(page.getByText(/S'emploie en arrivant/)).toBeVisible();

  /* La traduction naturelle n'apparaît que si la langue cible diffère de
     celle de la fiche : ici la cible par défaut est FR, donc aucune
     traduction n'est affichée — c'est vérifié dans le test suivant (EN→FR). */
  await expect(page.getByText("Traduction naturelle")).toHaveCount(0);

  // 6. Aucune invention : la définition Urban Dictionary qui avait produit
  // « vodka + jus d'orange » pour cette requête française n'apparaît pas.
  const main = page.locator("main").first();
  await expect(main).not.toContainText(/vodka|screwdriver|orange juice/i);

  expectCleanNetwork(net);
  expectNoBrowserErrors(net);
});

test("Preview : Atlas signale une expression dépendante du contexte", async ({
  page,
  net,
}) => {
  test.setTimeout(180_000);

  await openGuest(page, `AtlasCtx${Date.now().toString(36).slice(-4)}`);
  await page.goto("/app/atlas", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });

  await atlasSearch(page, "spin the block");

  await expect(page.getByText("Sens dépendant du contexte")).toBeVisible({
    timeout: 45_000,
  });
  await expect(
    page.getByText(/contextes de conflit dans une partie des usages/),
  ).toBeVisible();
  await expect(page.getByText("Explication contextuelle")).toBeVisible();

  // 4. Traduction naturelle réelle : fiche anglaise → cible FR.
  await expect(page.getByText("Traduction naturelle")).toBeVisible();
  await expect(
    page.getByText("Refaire un tour dans le quartier").first(),
  ).toBeVisible();

  expectCleanNetwork(net);
  expectNoBrowserErrors(net);
});

test("Preview : Atlas refuse honnêtement un terme inconnu", async ({
  page,
  net,
}) => {
  test.setTimeout(180_000);

  await openGuest(page, `AtlasVide${Date.now().toString(36).slice(-4)}`);
  await page.goto("/app/atlas", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });

  await atlasSearch(page, "zzqxwv");

  // 5. Fallback : l'absence de fiche est dite, jamais comblée par une
  // définition inventée.
  /* La cascade externe a des délais par requête (6 s) mais aucun budget
     global : on borne largement pour distinguer « lent » de « bloqué » et
     on mesure le temps réel dans le rapport. */
  const t0 = Date.now();
  await expect(
    page.getByText(/Je n'ai pas de fiche fiable pour « zzqxwv »/),
  ).toBeVisible({ timeout: 150_000 });
  console.log(`[atlas] fallback honnête après ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await expect(page.getByText("Fiche vérifiée")).toHaveCount(0);
  await expect(page.getByText("Sens réel")).toHaveCount(0);

  expectCleanNetwork(net);
  expectNoBrowserErrors(net);
});
