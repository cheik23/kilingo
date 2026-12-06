import { expect, test } from "@playwright/test";
import { openGuest } from "./guestSession";

const ROUTES = [
  "/app",
  "/app/memory",
  "/app/discover",
  "/app/shadow",
  "/app/hub",
  "/app/space",
  "/app/analytics",
  "/app/store",
  "/app/achievements",
  "/app/ranking",
  "/app/atlas",
  "/app/sleep",
  "/app/library",
  "/app/history",
  "/app/favorites",
  "/app/settings",
] as const;

const FRENCH = /\b(Réessayer|Chargement|Aucun|Aucune|Enregistrer|Supprimer|Rechercher|Fermer|Annuler|Suivant|Précédent|Impossible|indisponible|Déconnexion|Connexion|Paramètres|Boutique|Profil|Tous|Toutes|Cette semaine|Ce mois|Aujourd'hui|Mes filleuls|Ma bibliothèque|Expression du jour|Lancer|Voir|Ouvrir|Choisir|Ajouter|Traduire|Langue|Volume|Lecture|Pause|Succès|Objectifs|Activité|Niveau|Mots maîtrisés|Cartes à réviser)\b/i;

test("audit i18n navigateur — anglais, allemand, japonais, swahili", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "w1280", "audit i18n exécuté une fois");
  test.setTimeout(240_000);
  await openGuest(page, `I18n${Date.now().toString(36).slice(-4)}`);

  for (const lang of ["en", "de", "ja", "sw"]) {
    await page.evaluate((code) => {
      localStorage.setItem("ui_lang", code);
      localStorage.setItem("kilingo.interfaceLang.chosen", "1");
    }, lang);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
    const report: Array<{ route: string; text: string }> = [];
    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1200);
      const texts = await page.evaluate(() =>
        Array.from(document.querySelectorAll("nav, header, button, label, h1, h2, h3, [role=dialog]"))
          .filter((el) => {
            const style = getComputedStyle(el as HTMLElement);
            const rect = (el as HTMLElement).getBoundingClientRect();
            return style.visibility !== "hidden" && style.display !== "none" && rect.width > 0 && rect.height > 0;
          })
          .map((el) => (el as HTMLElement).innerText.trim().replace(/\s+/g, " "))
          .filter((s) => s.length > 0 && s.length < 160),
      );
      const unique = [...new Set(texts)];
      const french = unique.filter((s) => FRENCH.test(s));
      if (french.length) report.push({ route, text: french.join(" | ") });
    }
    console.log(`\n[${lang}] ${report.length} route(s) avec français résiduel`);
    for (const r of report) console.log(`${r.route}: ${r.text}`);
    // L'audit est informatif : on ne fait échouer que si TOUTES les routes
    // sont françaises (preuve que la bascule ne fonctionne pas).
    expect(report.length, `bascule ${lang} inopérante`).toBeLessThan(ROUTES.length);
  }
});
