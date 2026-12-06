/* ═══════════════════════════════════════════════════════════════════════
   RECETTE LOCALE — parcours sur téléphone émulé (Chromium).

   Limite assumée : ce n'est PAS un iPhone réel ni Safari/WebKit. Le moteur
   est Chromium avec un viewport, un user-agent et le tactile émulés. Les
   points spécifiques à iOS (safe areas, clavier Safari, installation sur
   l'écran d'accueil) restent à confirmer sur appareil.

   Une seule demande OTP est émise pour toute la suite : le projet
   `iphone-13` la porte, `pixel-7` ne fait que naviguer. Cela évite de
   spammer le fournisseur d'emails pendant les itérations.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";
import { dismissInterfaceLanguageGate } from "./guestSession";

/** Boîte jetable contrôlée : fournie par l'environnement local, jamais
 *  versionnée (`.env.preview.e2e.local`, ignoré par Git) ni déduite en CI.
 *  Sans adresse, aucun envoi n'est déclenché : le test est explicitement
 *  ignoré plutôt que d'envoyer un OTP à une boîte que personne ne lit. */
const OTP_EMAIL = (
  process.env.LOCAL_E2E_OTP_EMAIL ??
  process.env.PREVIEW_TEST_EMAIL ??
  ""
).trim();

async function noHorizontalOverflow(page: import("@playwright/test").Page) {
  const metrics = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(Math.max(metrics.doc, metrics.body)).toBeLessThanOrEqual(metrics.viewport + 1);
}

test("téléphone : demande OTP réelle et écran de saisie", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "iphone-13",
    "une seule demande OTP pour toute la suite (portée par iphone-13)",
  );
  test.skip(
    !OTP_EMAIL,
    "aucune boîte de test configurée (LOCAL_E2E_OTP_EMAIL) — aucune demande OTP émise",
  );

  await page.goto("/auth", { waitUntil: "domcontentloaded" });
  await dismissInterfaceLanguageGate(page);
  await expect(page.locator("h1").first()).toBeVisible();

  const email = page.getByPlaceholder("name@example.com");
  await email.fill(OTP_EMAIL);
  await page.getByRole("button", { name: /Recevoir mon code/i }).click();

  // L'écran de saisie prouve que la requête a été acceptée par le backend
  // Development (le code lui-même n'est jamais lu ni journalisé ici).
  // S'il est refusé, le test ÉCHOUE en nommant la cause : la mission interdit
  // de transformer un échec réel en SKIP. L'absence de clé OTP reste un
  // blocage externe déclaré, pas un succès.
  const stepHeading = page.getByRole("heading", { name: /Vérifie ta boîte mail/i });
  const requestError = page
    .getByText(
      /Impossible d'envoyer le code|momentanément indisponible|Trop de demandes|met trop de temps/i,
    )
    .first();
  const outcome = await Promise.race([
    stepHeading
      .waitFor({ state: "visible", timeout: 30_000 })
      .then(() => "etape" as const)
      .catch(() => "timeout" as const),
    requestError
      .waitFor({ state: "visible", timeout: 30_000 })
      .then(() => "refus" as const)
      .catch(() => "timeout" as const),
  ]);
  if (outcome !== "etape") {
    throw new Error(
      "BLOCKED — envoi OTP refusé : FREEBUFF_EMAIL_OTP_API_KEY absente du déploiement Development (voir docs/recette-preview.md). Ce n'est pas un PASS ni un SKIP.",
    );
  }
  await noHorizontalOverflow(page);
});

test("téléphone : clavier virtuel simulé et retour arrière", async ({ page }, testInfo) => {
  // Scénario de téléphone : le rejouer sur les projets de largeur desktop
  // n'ajouterait rien (le viewport est de toute façon réduit à 390×420).
  test.skip(
    !["iphone-13", "pixel-7"].includes(testInfo.project.name),
    "scénario de téléphone : projets émulés uniquement",
  );
  await page.goto("/", { waitUntil: "domcontentloaded" });
  // La question de langue de première ouverture est une modale assumée :
  // ce test vérifie le titre de la page, pas la modale. On la ferme avant
  // de mesurer (sinon c'est elle, et non un panneau fixe, qui recouvre le h1).
  await dismissInterfaceLanguageGate(page);
  await expect(page.locator("h1").first()).toBeVisible();

  // Hauteur réduite ≈ clavier ouvert sur un téléphone.
  await page.setViewportSize({ width: 390, height: 420 });
  await noHorizontalOverflow(page);
  const heading = page.locator("h1").first();
  await expect(heading).toBeVisible();
  // Le titre doit rester atteignable : aucun panneau fixe ne doit l'occulter.
  const covered = await heading.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const top = document.elementFromPoint(
      Math.min(window.innerWidth - 5, Math.max(5, box.x + box.width / 2)),
      Math.min(window.innerHeight - 5, Math.max(5, box.y + box.height / 2)),
    );
    return top ? !node.contains(top) && top !== node : false;
  });
  expect(covered, "un panneau recouvre le titre quand la hauteur est réduite").toBe(false);

  // Retour arrière puis navigation : pas de menu coincé, pas d'écran vide.
  await page.goto("/auth", { waitUntil: "domcontentloaded" });
  await dismissInterfaceLanguageGate(page);
  await expect(page.locator("h1").first()).toBeVisible();
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible();
  await noHorizontalOverflow(page);
});
