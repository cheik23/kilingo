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
  "/app/invite",
  "/app/discover",
  "/app/memory",
  "/app/shadow",
  "/app/sleep",
  "/app/screen",
  "/app/music",
  "/app/library",
  "/app/settings",
] as const;

const GROUPS = [
  ["en", "es", "de", "pt", "ja"],
  ["zh", "ar", "ru", "sw", "ln"],
  ["ha", "yo", "zu", "wo"],
] as const;

const FRENCH =
  /\b(Réessayer|Chargement|Aucun|Aucune|Enregistrer|Supprimer|Rechercher|Fermer|Annuler|Suivant|Précédent|Impossible|indisponible|Déconnexion|Connexion|Paramètres|Boutique|Tous|Toutes|Cette semaine|Ce mois|Mes filleuls|Ma bibliothèque|Expression du jour|Lancer|Voir|Ouvrir|Choisir|Ajouter|Traduire|Langue|Lecture|Pause|Succès|Objectifs|Activité|Niveau|Mots maîtrisés|Cartes à réviser|Ton sanctuaire|Ma mémoire|Ma progression|Mon espace|Tableau de bord|Classement|Défis|Parrainage|Thème|Apparence|Compte|Sauvegard|Favoris|Historique|Bibliothèque|Explorer|Découvrir|Analyser|Sous-titres|Fiches|Synchronis|Import|Fichier|Coller|Glisser|Déposer|Muet|Plein écran|Qualité|Vitesse|Traduire vers|Clique pour|Aucun fichier|Télécharger|Choisis|Afficher|Masquer|Modifier|Créer|Rejoindre|Quitter|Partager|Copier|Lien copié|Chargement de|Introuvable|Réservé|Retour à|Bonne|Mauvaise|Félicitations|Essaie|Essayer|Recommencer|Continuer|Terminer|Valider|Ignorer|Passer|Aide|À propos|Confidentialité|Conditions|Se déconnecter|Se connecter|Créer un compte|Mot de passe|Adresse e-mail|Nom d'utilisateur|Enregistré|Échec|Erreur|Réussi|Bravo|Gagné|Perdu|Nouveau|Nouvelle|Populaire|Tendance|Récent|Semaine|Mois|Année|Demain|Jamais|Toujours|Souvent|Parfois)\b/i;

for (const [index, group] of GROUPS.entries()) {
  test(`audit i18n complet — groupe ${index + 1} (${group.join(", ")})`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "w1280", "audit i18n exécuté une fois");
    test.setTimeout(300_000);
    await openGuest(page, `All${index}${Date.now().toString(36).slice(-4)}`);

    for (const lang of group) {
      await page.evaluate((code) => {
        localStorage.setItem("ui_lang", code);
        localStorage.setItem("kilingo.interfaceLang.chosen", "1");
      }, lang);
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
      const report: Array<{ route: string; text: string }> = [];
      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(900);
        const texts = await page.evaluate(() => {
          const nodes = Array.from(
            document.querySelectorAll(
              "nav, header, button, label, h1, h2, h3, h4, p, li, [role=tab], [role=dialog], [role=menuitem], select, option, [aria-label]",
            ),
          );
          const out: string[] = [];
          for (const el of nodes) {
            const style = getComputedStyle(el as HTMLElement);
            const rect = (el as HTMLElement).getBoundingClientRect();
            if (style.visibility === "hidden" || style.display === "none") continue;
            if (rect.width <= 0 || rect.height <= 0) continue;
            const text = ((el as HTMLElement).innerText ?? el.textContent ?? "")
              .trim()
              .replace(/\s+/g, " ");
            if (!text || text.length > 240) continue;
            out.push(text);
            const aria = el.getAttribute("aria-label");
            if (aria) out.push(aria.trim());
          }
          return [...new Set(out)];
        });
        const french = texts.filter(
          (s) => FRENCH.test(s) && !/CC BY|CC0/.test(s),
        );
        if (french.length) {
          report.push({ route, text: french.slice(0, 8).join(" | ") });
        }
      }
      console.log(`\n[${lang}] ${report.length} route(s) avec français résiduel`);
      for (const r of report) console.log(`${r.route}: ${r.text}`);
      // Le seul faux positif connu est allemand : « Uni-Pause », « Prof
      // Slang » et « Studieren » sont du texte allemand. Toute autre route
      // signalée fait échouer l'audit, même une seule.
      const unexpected = report.filter(
        (r) =>
          !(
            lang === "de" &&
            r.route === "/app/conversation" &&
            /Uni-Pause|Prof Slang|Studieren/.test(r.text)
          ),
      );
      expect(
        unexpected,
        `${lang}: français résiduel hors faux positif allemand`,
      ).toEqual([]);
    }
  });
}
