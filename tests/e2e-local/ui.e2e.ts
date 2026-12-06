/* ═══════════════════════════════════════════════════════════════════════
   RECETTE LOCALE — layout aux dix largeurs exigées.

   Chaque page est chargée dans le viewport du projet (`w320` … `w1440`,
   puis les deux téléphones émulés). On vérifie des faits mesurables :

     · aucun débordement horizontal (document ET body) ;
     · le contenu principal est rendu (pas seulement le shell React) ;
     · le titre principal tient dans la largeur visible ;
     · aucune exception JS, aucune erreur console inattendue ;
     · les boutons visibles offrent une zone tactile >= 40x40 px.

   Tolérance documentée : les liens « en ligne » (dans une phrase, un
   paragraphe) ne sont pas jugés sur 40x40 — leur taille est imposée par le
   texte qui les entoure. Sont mesurés : tous les boutons, et tous les liens
   dont la mise en page n'est pas `display:inline` (marque, CTA, cartes).
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test, type Page } from "@playwright/test";
import { openGuest } from "./guestSession";

const PAGES = [
  { path: "/", label: "accueil" },
  { path: "/auth", label: "connexion" },
  { path: "/invite", label: "invitation" },
  { path: "/app", label: "application protégée" },
] as const;

/** Bruit connu, sans rapport avec un défaut applicatif. */
const IGNORED_CONSOLE = [
  /ResizeObserver loop/i,
  /Service worker\s*:\s*enregistrement impossible/i,
];

type Metrics = {
  overflowDocument: number;
  overflowBody: number;
  viewport: number;
  heading: { x: number; width: number; text: string } | null;
  rootLength: number;
  smallTargets: string[];
  overflowing: string[];
};

async function measure(page: Page): Promise<Metrics> {
  return page.evaluate(() => {
    const root = document.getElementById("root");
    const h1 = document.querySelector("h1");
    const rect = h1?.getBoundingClientRect();
    const smallTargets: string[] = [];

    // Boutons + liens d'ACTION. Un lien de texte (`display:inline`, dans une
    // phrase) suit la taille de son texte : il n'est pas jugé sur 40x40.
    // L'ancien sélecteur ne mesurait que `a[data-touch-target='true']`, dont
    // il n'existait aucune occurrence : les ancres d'action (marque, CTA) lui
    // échappaient entièrement.
    const targets = document.querySelectorAll<HTMLElement>(
      "button, [role='button'], a[href]",
    );
    for (const node of targets) {
      const style = window.getComputedStyle(node);
      if (style.visibility === "hidden" || style.display === "none") continue;
      if (node.getAttribute("aria-hidden") === "true") continue;
      if (node.tagName === "A" && style.display === "inline") continue;
      const box = node.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      // Un bouton peut être visuellement plus petit que sa cible si son
      // conteneur porte le padding : on mesure le plus proche parent cliquable.
      const hit = node.closest<HTMLElement>("button, [role='button']") ?? node;
      const hitBox = hit.getBoundingClientRect();
      if (hitBox.width < 40 || hitBox.height < 40) {
        const label = (node.textContent ?? "").trim().slice(0, 30) || node.className;
        smallTargets.push(`${label} (${Math.round(hitBox.width)}x${Math.round(hitBox.height)})`);
      }
    }

    // Diagnostic : nommer les éléments qui dépassent, pas seulement la
    // largeur totale (sinon il faut rejouer à l'aveugle).
    const overflowing: string[] = [];
    for (const node of document.querySelectorAll<HTMLElement>("body *")) {
      const box = node.getBoundingClientRect();
      if (box.width === 0) continue;
      if (box.right > window.innerWidth + 1) {
        const label = (node.textContent ?? "").trim().slice(0, 32);
        overflowing.push(
          `${node.tagName.toLowerCase()}.${String(node.className).slice(0, 50)} [${Math.round(box.left)}..${Math.round(box.right)}] ${label}`,
        );
        if (overflowing.length >= 8) break;
      }
    }

    return {
      overflowDocument: document.documentElement.scrollWidth,
      overflowBody: document.body.scrollWidth,
      viewport: window.innerWidth,
      heading: rect
        ? { x: rect.x, width: rect.width, text: (h1?.textContent ?? "").trim().slice(0, 60) }
        : null,
      rootLength: root?.innerHTML.length ?? 0,
      smallTargets,
      overflowing,
    };
  });
}

for (const pageUnderTest of PAGES) {
  test(`${pageUnderTest.label} — layout et ergonomie`, async ({ page }, testInfo) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(pageUnderTest.path, { waitUntil: "domcontentloaded" });

    // /app est protégé : il doit renvoyer vers /auth, jamais afficher un
    // écran vide ni une boucle de chargement.
    if (pageUnderTest.path === "/app") {
      await page.waitForURL(/\/auth(\?|$)/, { timeout: 20_000 });
    }

    const heading = page.locator("h1").first();
    await expect(heading).toBeVisible({ timeout: 20_000 });

    const metrics = await measure(page);
    const width = testInfo.project.use.viewport?.width ?? metrics.viewport;

    expect(metrics.rootLength, "React n'a pas hydraté la page").toBeGreaterThan(300);
    expect(
      Math.max(metrics.overflowDocument, metrics.overflowBody),
      `débordement horizontal à ${width}px : document=${metrics.overflowDocument} body=${metrics.overflowBody} viewport=${metrics.viewport}`,
    ).toBeLessThanOrEqual(metrics.viewport + 1);

    expect(metrics.heading, "titre principal sans boîte mesurable").not.toBeNull();
    if (metrics.heading) {
      expect(metrics.heading.width, "titre de largeur nulle").toBeGreaterThan(20);
      expect(metrics.heading.x, "titre hors écran (gauche)").toBeGreaterThanOrEqual(-1);
      expect(
        metrics.heading.x + metrics.heading.width,
        `titre débordant à droite à ${width}px (« ${metrics.heading.text} »)`,
      ).toBeLessThanOrEqual(metrics.viewport + 2);
    }

    expect(metrics.smallTargets, "cibles tactiles < 40x40 px").toEqual([]);
    expect(pageErrors, `exceptions JS : ${pageErrors.join(" · ")}`).toEqual([]);

    const unexpected = consoleErrors.filter(
      (text) => !IGNORED_CONSOLE.some((pattern) => pattern.test(text)),
    );
    expect(unexpected, `erreurs console : ${unexpected.join(" · ")}`).toEqual([]);
  });
}

/**
 * Écrans CONNECTÉS aux largeurs réelles.
 *
 * Les parcours métier (profil, apprentissage, IA…) tournent une seule fois
 * en 1280 px pour rester rapides. Ce test complète la couverture responsive
 * avec une vraie session invitée, à CHAQUE largeur/projet : les écrans
 * applicatifs ne doivent ni déborder ni perdre leur titre.
 */
test("application connectée — écrans clés sans débordement", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await openGuest(page);
  const width = testInfo.project.use.viewport?.width ?? 0;

  for (const path of ["/app/space", "/app/discover", "/app/memory", "/app/quiz"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(
      page.locator("h1, h2").first(),
      `${path} sans titre`,
    ).toBeVisible({ timeout: 30_000 });
    const metrics = await measure(page);
    expect(
      Math.max(metrics.overflowDocument, metrics.overflowBody),
      `débordement horizontal sur ${path} à ${width}px : document=${metrics.overflowDocument} body=${metrics.overflowBody} viewport=${metrics.viewport} · ${metrics.overflowing.join(" | ")}`,
    ).toBeLessThanOrEqual(metrics.viewport + 1);
    expect(metrics.rootLength, `${path} n'a pas hydraté`).toBeGreaterThan(300);
  }
});
