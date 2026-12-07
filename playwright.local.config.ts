import { defineConfig, devices } from "@playwright/test";

import { loadLocalPreviewEnv } from "./scripts/preview/load-local-env.mjs";

// Fichier local ignoré par Git (boîte de test, bypass) : en CI il est absent
// et les secrets Actions restent seuls en jeu.
loadLocalPreviewEnv();

/* ═══════════════════════════════════════════════════════════════════════
   RECETTE LOCALE — responsive, mobile émulé, PWA.

   Cible : le build de production servi en local (`vite preview`), pas la
   Preview hébergée (voir playwright.preview.config.ts pour celle-ci).

   Aucune capture, trace ni vidéo : ces artefacts peuvent contenir une
   session ou une adresse de test. Ils ne doivent jamais finir dans Git.

   Projets :
     · w320 … w1440  — les dix largeurs exigées par la recette ;
     · iphone-13 / pixel-7 — émulation Chromium (PAS Safari/WebKit : un
       iPhone réel reste à valider, l'émulation ne le remplace pas).

   Prérequis hôte : `npx playwright install chromium --with-deps`. Sur une VM
   sans fontconfig ni polices, Chromium mesure tout texte à 0 px et Playwright
   déclare alors chaque titre « hidden » : ce n'est pas un défaut de l'app,
   c'est l'hôte qu'il faut compléter (fontconfig + fonts-dejavu-core).
   ═══════════════════════════════════════════════════════════════════════ */

const BASE_URL = (process.env.LOCAL_E2E_BASE_URL ?? "http://127.0.0.1:4173").trim();

const WIDTHS = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440] as const;

/** `devices[...]` porte `defaultBrowserType` (WebKit pour iPhone) : on ne
 *  garde que les propriétés d'émulation, le moteur reste Chromium. */
function emulation(device: (typeof devices)[string]) {
  const { defaultBrowserType: _engine, ...use } = device;
  // Le moteur écarté est volontairement non utilisé : il n'est là que pour
  // être retiré de l'émulation. `void` rend l'intention explicite.
  void _engine;
  return use;
}

export default defineConfig({
  testDir: "./tests/e2e-local",
  testMatch: "**/*.e2e.ts",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    locale: "fr-FR",
    // Le service worker est justement ce que la recette PWA vérifie.
    serviceWorkers: "allow",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [
    ...WIDTHS.map((width) => ({
      name: `w${width}`,
      use: { viewport: { width, height: 900 } },
    })),
    { name: "iphone-13", use: emulation(devices["iPhone 13"]) },
    { name: "pixel-7", use: emulation(devices["Pixel 7"]) },
  ],
});
