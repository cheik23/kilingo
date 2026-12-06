import { defineConfig, devices } from "@playwright/test";

/* ═══════════════════════════════════════════════════════════════════════
   BANC MÉDIA — synchronisation vidéo/sous-titres sur un VRAI élément média

   Distinct de `playwright.local.config.ts` (qui teste le build de
   production servi par `vite preview`) : ce banc charge une page de test
   Vite (`tests/media-harness.html`) pour importer directement les modules
   `mediaClock` et `subtitleTimeline`. Il utilise Chromium, un WAV
   déterministe de 3 min 49 et le parseur SRT réel.

   Aucune capture, trace ni vidéo : mêmes règles que la recette locale.
   ═══════════════════════════════════════════════════════════════════════ */

export default defineConfig({
  testDir: "./tests/e2e-media",
  testMatch: "**/*.e2e.ts",
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:5173",
    locale: "fr-FR",
    serviceWorkers: "block",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  webServer: {
    command:
      "bun x vite --host 127.0.0.1 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173/tests/media-harness.html",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
