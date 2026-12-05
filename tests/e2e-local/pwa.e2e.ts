/* ═══════════════════════════════════════════════════════════════════════
   RECETTE LOCALE — PWA réellement exercée dans Chromium.

   Ce que ce fichier prouve, et que `tests/pwa.test.ts` ne peut pas prouver
   (il lit des fichiers) :
     · le manifeste et les icônes sont réellement servis ;
     · le service worker prend le contrôle de la page après reload ;
     · hors ligne, une navigation répond encore (cache ou /offline.html) au
       lieu de l'écran d'erreur du navigateur ;
     · le retour en ligne rend l'application de nouveau opérationnelle.

   Limite : installation sur l'écran d'accueil iOS/Android et comportement
   du vrai Safari mobile non couverts ici.
   ═══════════════════════════════════════════════════════════════════════ */

import { expect, test } from "@playwright/test";

test("PWA : manifeste, icônes, service worker, hors ligne", async ({ page, context }, testInfo) => {
  test.skip(
    testInfo.project.name !== "w1280",
    "recette PWA exécutée une seule fois (projet w1280)",
  );
  test.setTimeout(120_000);

  /* 1 — Manifeste et icônes réellement servis */
  await page.goto("/manifest.webmanifest");
  const manifest = JSON.parse(await page.locator("body").innerText()) as {
    name: string;
    short_name: string;
    display: string;
    start_url: string;
    icons: { src: string; sizes: string; type: string }[];
  };
  expect(manifest.name).toContain("Kɪ́LINGO");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");

  for (const size of ["192x192", "512x512"]) {
    const icon = manifest.icons.find((entry) => entry.sizes === size);
    expect(icon, `icône ${size} absente du manifeste`).toBeTruthy();
    const response = await page.request.get(icon!.src);
    expect(response.status(), `icône ${size} non servie`).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  }

  /* 2 — Service worker : enregistré puis réellement aux commandes */
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible();

  const registered = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000)),
    ]);
    return Boolean(registration);
  });
  expect(registered, "service worker non enregistré").toBe(true);

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
      timeout: 20_000,
    })
    .toBe(true);

  /* 2bis — Chemin de mise à jour : `update()` doit aboutir sans laisser
     l'app incohérente. Un vrai changement de version exige de déployer un
     nouveau `sw.js` : cette suite ne peut pas le simuler, elle vérifie que
     le déclencheur ne bloque pas et que la page reste utilisable après. */
  const updateOutcome = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return "absente";
    try {
      await registration.update();
      return "ok";
    } catch (error) {
      return `échec: ${(error as Error).message.slice(0, 80)}`;
    }
  });
  expect(updateOutcome, "registration.update() a échoué").toBe("ok");
  await expect(page.locator("h1").first()).toBeVisible();

  /* 3 — Hors ligne : la navigation doit encore aboutir */
  await context.setOffline(true);
  let reloadError: string | null = null;
  try {
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30_000 });
  } catch (error) {
    reloadError = error instanceof Error ? error.message : String(error);
  }
  expect(reloadError, `reload hors ligne sans réponse : ${reloadError ?? ""}`).toBeNull();

  // Le shell doit réellement se monter hors ligne (le document en cache
  // référence des assets eux aussi en cache) : on attend le titre plutôt
  // que de mesurer un innerText encore vide au premier tick.
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 20_000 });
  const offline = await page.evaluate(() => ({
    text: document.body.innerText.replace(/\s+/g, " ").trim(),
    title: document.title,
  }));
  expect(offline.text.length, "page hors ligne vide").toBeGreaterThan(100);
  // Ni l'écran d'erreur Chromium ni une réponse vide.
  expect(offline.title).not.toMatch(/n’est pas accessible|not available|ERR_INTERNET/i);
  expect(offline.text).toMatch(/Kɪ́LINGO|Kilingo/i);
  // La bannière de mode lecture prouve que l'app sait qu'elle est hors ligne.
  expect(offline.text).toMatch(/Hors ligne|hors ligne/);

  /* 4 — Retour en ligne : l'application repart */
  await context.setOffline(false);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30_000 });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 20_000 });
  const online = await page.evaluate(() => document.body.innerText.length);
  expect(online).toBeGreaterThan(100);
});
