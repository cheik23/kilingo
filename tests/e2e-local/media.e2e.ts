/* ═══════════════════════════════════════════════════════════════════════
   MODULE MÉDIAS — parcours navigateur sans clé externe.

   Les quatre modules du Media Hub sont ouverts, ainsi que la bibliothèque,
   l'historique et les favoris. On vérifie que l'écran monte, qu'aucune
   exception JS ne survient et qu'un contenu inconnu affiche l'état d'erreur
   prévu plutôt qu'un écran vide.

   NON COUVERT ICI (dépendances externes) : recherche/lecture réelles chez
   les fournisseurs, traduction et sous-titres par Groq, cache de paroles.
   Les fonctions de politique d'adresse, de droits et de repli sont testées
   hors navigateur (`mediaResolver`, `subtitles`, `convexSecurity`).
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import { openGuest } from "./guestSession";

const MODULES = [
  { path: "/app/screen", heading: /Films/i },
  { path: "/app/music", heading: /Musiques/i },
  { path: "/app/books", heading: /Livres/i },
  { path: "/app/talk", heading: /Podcasts/i },
] as const;

test("médias : modules, bibliothèques et fiche inconnue", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours médias exécuté une fois (largeur 1280)",
  );
  test.setTimeout(180_000);

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await openGuest(page);

  for (const module of MODULES) {
    await page.goto(module.path, { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Media Hub").first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByLabel("Langue du média").first()).toBeVisible();
    // Le libellé du module est présent dans l'en-tête de la coquille.
    await expect(page.getByText(module.heading).first()).toBeVisible();
  }

  for (const library of [
    { path: "/app/library", heading: "Ma bibliothèque" },
    { path: "/app/history", heading: "Historique" },
    { path: "/app/favorites", heading: "Favoris" },
  ] as const) {
    await page.goto(library.path, { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: library.heading, level: 1 }),
    ).toBeVisible({ timeout: 30_000 });
  }

  await page.goto("/app/content/cle-inexistante-e2e", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByText("Ce contenu n'est pas (encore) indexé."),
  ).toBeVisible({ timeout: 30_000 });

  expect(pageErrors, `exceptions JS : ${pageErrors.join(" · ")}`).toEqual([]);
});
