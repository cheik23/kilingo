import { expect, test, type Page } from "@playwright/test";

/* ═══════════════════════════════════════════════════════════════════════
   SYNCHRONISATION RÉELLE — média 3:49, horloge `currentTime`, SRT réel

   Chaque test déplace le VRAI `<audio>` du banc, puis lit l'état rendu par
   `attachMediaClock` + `buildTimeline`. Les instants testés sont ceux
   exigés par la mission : 0:00, 0:59, 1:33, 2:09, 2:24, la fin, ainsi que
   les trous, retours arrière, avances, pause/reprise et vitesse.

   Le média est un WAV déterministe généré par
   `scripts/generate-shadow-media-fixture.mjs` (bips aux repères) : le
   fichier original de l'utilisateur n'était pas présent dans le workspace,
   et ce banc ne prétend pas l'avoir testé.
   ═══════════════════════════════════════════════════════════════════════ */

type HarnessState = {
  time: number;
  duration: number;
  paused: boolean;
  ended: boolean;
  rate: number;
  activeId: string;
  original: string;
  translation: string;
  missing: boolean;
};

declare global {
  interface Window {
    __harness: {
      seek: (t: number) => void;
      play: () => Promise<void>;
      pause: () => void;
      rate: (r: number) => void;
      state: () => HarnessState;
    };
  }
}

test.describe.configure({ mode: "serial" });

async function openHarness(page: Page) {
  await page.goto("/tests/media-harness.html");
  await expect(page.getByTestId("ready")).toHaveText("ready");
  await expect(page.getByTestId("segments")).toHaveText("7");
}

async function state(page: Page): Promise<HarnessState> {
  return page.evaluate(() => window.__harness.state());
}

async function seek(page: Page, t: number) {
  await page.evaluate((value) => window.__harness.seek(value), t);
  await expect
    .poll(async () => (await state(page)).time, { timeout: 5_000 })
    .toBeCloseTo(t, 1);
  // `currentTime` change avant les événements `seeking`/`seeked` : le texte
  // affiché est mis à jour par l'horloge au tick suivant. Attendre le temps
  // RENDU évite de lire un état d'une frame antérieure (le test porte sur
  // le texte, pas sur la rapidité de la boucle rAF).
  await expect
    .poll(
      async () =>
        page.evaluate(() =>
          Number(document.getElementById("root")?.dataset.time ?? "NaN"),
        ),
      { timeout: 5_000 },
    )
    .toBeCloseTo(t, 1);
}

async function play(page: Page) {
  // Clic réel : geste utilisateur, donc aucune politique d'autoplay ne
  // bloque la lecture du banc.
  await page.getByRole("button", { name: "Lire" }).click();
  await expect.poll(async () => (await state(page)).paused, { timeout: 5_000 }).toBe(false);
}

async function pause(page: Page) {
  await page.evaluate(() => window.__harness.pause());
  await expect.poll(async () => (await state(page)).paused, { timeout: 5_000 }).toBe(true);
}

test("le média de test dure bien 3:49 et les 7 segments sont sains", async ({ page }) => {
  await openHarness(page);
  const s = await state(page);
  expect(s.duration).toBeCloseTo(229, 1);
  await expect(page.getByTestId("quality")).toContainText("sain");
});

test("0:00 — première phrase et sa traduction", async ({ page }) => {
  await openHarness(page);
  const s = await state(page);
  expect(s.activeId).toBe("0");
  expect(s.original).toBe("On commence au début");
  expect(s.translation).toBe("We start at the beginning");
  expect(s.missing).toBe(false);
});

test("0:59 — le segment affiché est bien celui de 59 s", async ({ page }) => {
  await openHarness(page);
  await seek(page, 59);
  const s = await state(page);
  expect(s.activeId).toBe("2");
  expect(s.original).toBe("Cinquante-neuf secondes");
  expect(s.translation).toBe("Fifty-nine seconds");
});

test("1:33 — recalcul immédiat au seek (en pause)", async ({ page }) => {
  await openHarness(page);
  await seek(page, 93);
  const s = await state(page);
  expect(s.activeId).toBe("3");
  expect(s.original).toBe("Une minute trente-trois");
});

test("2:09 — le segment correspond au temps, pas au précédent", async ({ page }) => {
  await openHarness(page);
  await seek(page, 129);
  const s = await state(page);
  expect(s.activeId).toBe("4");
  expect(s.original).toBe("Deux minutes neuf");
});

test("2:24 — traduction absente affichée explicitement", async ({ page }) => {
  await openHarness(page);
  await seek(page, 144);
  const s = await state(page);
  expect(s.activeId).toBe("5");
  expect(s.original).toBe("Deux minutes vingt-quatre");
  expect(s.missing).toBe(true);
  expect(s.translation).toBe("Traduction indisponible");
  // Invariant : jamais l'original recopié dans la colonne traduction.
  expect(s.translation).not.toBe(s.original);
});

test("fin — 3:48.5 affiche la dernière phrase, la pause finale la conserve", async ({ page }) => {
  await openHarness(page);
  await seek(page, 228.5);
  expect((await state(page)).activeId).toBe("6");
  expect((await state(page)).original).toBe("La fin du média");

  // À la fin, la lecture est arrêtée : on conserve la dernière phrase
  // entendue (comportement de pause), jamais une phrase d'un autre instant.
  await seek(page, 229);
  const s = await state(page);
  expect(s.paused).toBe(true);
  expect(s.activeId).toBe("6");
  expect(s.original).toBe("La fin du média");
});

test("un trou pendant la lecture n'affiche jamais l'ancienne phrase", async ({ page }) => {
  await openHarness(page);
  await seek(page, 3.5);
  await play(page);
  // Pendant la lecture, on saute dans un long silence : paused reste faux,
  // donc aucun maintien de la phrase précédente n'est autorisé.
  await seek(page, 50);
  const s = await state(page);
  expect(s.paused).toBe(false);
  expect(s.activeId).toBe("");
  expect(s.original).toBe("—");
  expect(s.translation).toBe("—");
  await pause(page);
});

test("retour arrière et avance rapide recalculent le segment", async ({ page }) => {
  await openHarness(page);
  await seek(page, 129);
  expect((await state(page)).activeId).toBe("4");

  await seek(page, 59);
  expect((await state(page)).activeId).toBe("2");

  await seek(page, 93);
  expect((await state(page)).activeId).toBe("3");

  await seek(page, 0);
  expect((await state(page)).activeId).toBe("0");
});

test("lecture réelle : le temps avance et le segment suit", async ({ page }) => {
  await openHarness(page);
  await seek(page, 59);
  await play(page);
  await expect
    .poll(async () => (await state(page)).time, { timeout: 6_000 })
    .toBeGreaterThan(59.7);
  const s = await state(page);
  expect(s.activeId).toBe("2");
  expect(s.original).toBe("Cinquante-neuf secondes");
  await pause(page);
});

test("pause : le temps se fige et la phrase reste affichée", async ({ page }) => {
  await openHarness(page);
  await seek(page, 93);
  await play(page);
  await page.waitForTimeout(500);
  await pause(page);
  const frozen = await state(page);
  expect(frozen.activeId).toBe("3");

  await page.waitForTimeout(600);
  const after = await state(page);
  expect(after.time).toBeCloseTo(frozen.time, 1);
  expect(after.activeId).toBe("3");
});

test("vitesse 2× : le média accélère, le segment reste le bon", async ({ page }) => {
  await openHarness(page);
  await seek(page, 59);
  await page.evaluate(() => window.__harness.rate(2));
  await play(page);
  await expect
    .poll(async () => (await state(page)).time, { timeout: 6_000 })
    .toBeGreaterThan(60.2);
  const s = await state(page);
  expect(s.rate).toBe(2);
  expect(s.activeId === "2" || s.activeId === "3").toBe(true);
  expect(["Cinquante-neuf secondes", "Une minute trente-trois"]).toContain(s.original);
  await pause(page);
  await page.evaluate(() => window.__harness.rate(1));
});

test("seek pendant la lecture : le temps et le texte se recalient", async ({ page }) => {
  await openHarness(page);
  await seek(page, 129);
  await play(page);
  await page.waitForTimeout(300);
  await seek(page, 59);
  const s = await state(page);
  expect(s.activeId).toBe("2");
  expect(s.original).toBe("Cinquante-neuf secondes");
  await pause(page);
});

test("fin de lecture : ended est signalé et la dernière phrase est conservée", async ({ page }) => {
  await openHarness(page);
  await seek(page, 228.7);
  await play(page);
  await expect.poll(async () => (await state(page)).ended, { timeout: 8_000 }).toBe(true);
  const s = await state(page);
  expect(s.time).toBeGreaterThan(228.9);
  // `ended` implique pause : la dernière phrase reste lisible, elle n'est
  // ni remplacée par une autre ni effacée brutalement.
  expect(s.activeId).toBe("6");
  expect(s.original).toBe("La fin du média");
});
