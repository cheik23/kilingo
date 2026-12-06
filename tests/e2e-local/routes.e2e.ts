/* ═══════════════════════════════════════════════════════════════════════
   TOUTES LES PAGES ACCESSIBLES — smoke test invité (1280 px).

   Une seule identité invitée parcourt les routes déclarées dans
   `src/main.tsx`. Pour chacune : la page se monte, affiche un titre, ne
   renvoie pas vers `/auth`, ne montre pas la page 404 et ne produit aucune
   exception JS. Ce n'est PAS un test fonctionnel écran par écran (les
   parcours métier sont dans profile/learning/invite/ai/media) ; c'est la
   preuve qu'aucune route n'est cassée ou inaccessible à un invité.

   Les routes exigeant un identifiant (`/app/content/:key`,
   `/app/culture/:slug`) et `/app/admin` sont exclues : elles ne sont pas
   « accessibles » sans donnée/rôle, et les inventer serait un faux test.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import { openGuest } from "./guestSession";

const ROUTES = [
  "/app",
  "/app/space",
  "/app/analytics",
  "/app/dashboard",
  "/app/quiz",
  "/app/atlas",
  "/app/culture",
  "/app/conversation",
  "/app/store",
  "/app/ranking",
  "/app/achievements",
  "/app/signs",
  "/app/signs/credits",
  "/app/invite",
  "/app/discover",
  "/app/memory",
  "/app/shadow",
  "/app/sleep",
  "/app/screen",
  "/app/music",
  "/app/books",
  "/app/talk",
  "/app/explore",
  "/app/library",
  "/app/history",
  "/app/favorites",
  "/app/settings",
] as const;

test("invité : toutes les routes accessibles se montent sans erreur", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "smoke des routes exécuté une fois (1280 px)",
  );
  test.setTimeout(300_000);

  await openGuest(page);

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(`${page.url()} → ${error.message}`));

  for (const route of ROUTES) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page, `${route} a redirigé vers /auth`).not.toHaveURL(/\/auth(\?|$)/);
    // Certaines pages (Media Hub) n'ont pas de titre sémantique : on exige
    // un contenu principal réellement rendu, pas un écran vide.
    await expect(page.locator("main").first(), `${route} sans contenu`).toBeVisible({
      timeout: 30_000,
    });
    await page.waitForFunction(
      () => (document.querySelector("main")?.innerText ?? "").trim().length > 40,
      null,
      { timeout: 30_000 },
    );
    const text = (
      (await page.locator("main").first().innerText()) ?? ""
    ).trim();
    expect(text.length, `${route} : contenu vide`).toBeGreaterThan(40);
    expect(text.toLowerCase(), `${route} : page introuvable`).not.toContain(
      "introuvable",
    );
  }

  expect(pageErrors, `exceptions JS : ${pageErrors.join(" · ")}`).toEqual([]);
});
