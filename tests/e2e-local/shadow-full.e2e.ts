import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { openGuest } from "./guestSession";

const OUT = "artifacts/shadow";
mkdirSync(OUT, { recursive: true });

async function shot(page: Page, name: string): Promise<string> {
  const path = `${OUT}/${name}.png`;
  await page.screenshot({ path, fullPage: true });
  return path;
}

test.describe.configure({ mode: "serial" });

// Micro synthétique pour exercer réellement Flow Check (aucun périphérique
// physique n'existe dans la VM). Le score reste celui du moteur, pas un faux.
//
// Le filtre de projet est posé dans chaque test plutôt qu'en `beforeEach` :
// Playwright impose un motif de déstructuration comme premier paramètre de
// `beforeEach`, ce que la règle `no-empty-pattern` refuse — et contourner
// l'une ou l'autre reviendrait à désactiver un contrôle.
function onlyWide(testInfo: TestInfo): void {
  test.skip(
    testInfo.project.name !== "w1280",
    "parcours Shadow exécuté une seule fois (pas sur les 11 largeurs)",
  );
}

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  },
});

test("Shadow — import SRT du fixture, horodatage, traduction, expressions", async (
  { page },
  testInfo,
) => {
  onlyWide(testInfo);
  test.setTimeout(300_000);
  const logs: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (/shadow|subs|translat|slang|local-asr|pipeline/i.test(text)) {
      logs.push(`${msg.type()}: ${text}`);
    }
  });
  page.on("pageerror", (err) => logs.push(`pageerror: ${err.message}`));

  await openGuest(page, `Shadow${Date.now().toString(36).slice(-4)}`);
  await page.goto("/app/shadow", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /Sous-titres \(SRT\/VTT\)/ }).click();
  await expect(page.getByText("Importer des sous-titres")).toBeVisible();

  // Cible = espagnol, source du fichier = français. Le média reste en anglais
  // (langue de focus invitée), mais les segments importés déclarent fr.
  await page.locator("#target-lang").selectOption("es");
  await page.locator("#subs-source-lang").selectOption("fr");
  await page
    .locator('input[type="file"][accept=".srt,.vtt,.txt"]')
    .setInputFiles("tests/fixtures/shadow-229s.srt");

  await expect(page.getByTestId("shadow-transcript-section")).toBeVisible({
    timeout: 120_000,
  });
  await page.waitForTimeout(3000);
  const transcriptShot = await shot(page, "01-srt-transcript");

  // Toutes les phrases : le fixture contient 7 segments, dont 3:45.
  const showAll = page.getByRole("button", { name: /Afficher tout/i }).first();
  if (await showAll.count()) await showAll.click();
  await page.waitForTimeout(500);
  const segs = page.locator("[data-seg-id]");
  const segCount = await segs.count();
  const segTexts = await segs.allInnerTexts();
  const fullShot = await shot(page, "02-srt-all-segments");

  const last = segs.last();
  await last.click();
  await page.waitForTimeout(700);
  const activeText = await page
    .locator('[data-seg-id][data-active="true"]')
    .innerText()
    .catch(() => "");
  const activeOriginal = await page
    .getByTestId("shadow-active-original")
    .innerText()
    .catch(() => "");
  const activeTranslation = await page
    .getByTestId("shadow-active-translation")
    .innerText()
    .catch(() => "");
  await shot(page, "02b-srt-seek-345");

  const exprSection = page.getByTestId("shadow-expressions-section");
  const exprCount = Number(
    (await exprSection.getAttribute("data-count").catch(() => "0")) ?? "0",
  );
  let exprOpen = false;
  if (await exprSection.count()) {
    await exprSection.getByRole("button").first().click();
    exprOpen = true;
    await page.waitForTimeout(500);
  }
  const exprShot = await shot(page, "03-srt-expressions");

  const volume = page.locator('input[type="range"]').first();
  const volumeVisible = await volume.isVisible().catch(() => false);
  const audio = page.locator("audio, video").first();
  const mediaVisible = await audio.isVisible().catch(() => false);

  console.log("SHADOW_SRT_RESULT", {
    segCount,
    segTexts: segTexts.map((t) => t.replace(/\s+/g, " ").slice(0, 120)),
    exprCount,
    exprOpen,
    volumeVisible,
    mediaVisible,
    activeText: activeText.replace(/\s+/g, " ").slice(0, 160),
    activeOriginal,
    activeTranslation,
    shots: [transcriptShot, fullShot, exprShot, "artifacts/shadow/02b-srt-seek-345.png"],
  });
  console.log("SHADOW_LOGS", logs.slice(-80));

  expect(segCount).toBeGreaterThanOrEqual(7);
  expect(segTexts.join("\n")).toContain("3:45");
  expect(segTexts.join("\n")).toContain("La fin du média");
  expect(activeText).toContain("3:45");
  expect(activeOriginal).toContain("La fin du média");
  expect(activeTranslation.length).toBeGreaterThan(0);
});

test("Shadow — texte avec argot : expressions, fiche, Flow Check, Ma mémoire", async (
  { page },
  testInfo,
) => {
  onlyWide(testInfo);
  test.setTimeout(240_000);
  const logs: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (/shadow|slang|translat|memory|flow/i.test(text)) logs.push(`${msg.type()}: ${text}`);
  });
  await openGuest(page, `ShadowTxt${Date.now().toString(36).slice(-3)}`);
  await page.goto("/app/shadow", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
  await page.locator("#target-lang").selectOption("es");
  await page.getByRole("button", { name: "Texte", exact: true }).click();
  await page.locator("#text-draft").fill(
    "That fit is chopped. This brain rot is real. Got mogged at the gym today. Stop meat riding, he's mid.",
  );
  await page.getByRole("button", { name: /Analyser le texte/i }).click();

  await expect(page.getByTestId("shadow-transcript-section")).toBeVisible({
    timeout: 120_000,
  });
  await page.waitForTimeout(3000);
  const expr = page.getByTestId("shadow-expressions-section");
  const count = Number((await expr.getAttribute("data-count")) ?? "0");
  await shot(page, "04-text-transcript");
  await expr.getByRole("button").first().click();
  await page.waitForTimeout(500);
  const items = page.locator('[data-testid^="shadow-expression-"]');
  const itemCount = await items.count();
  const texts = itemCount ? await items.allInnerTexts() : [];
  await shot(page, "05-text-expressions");

  let fiche = false;
  let flow = false;
  let added = false;
  let flowScored = false;
  let memoryVisible = false;
  let expression = "";
  if (itemCount > 0) {
    const first = items.first();
    expression = (await first.locator("p.font-display").first().innerText()).trim();
    await first.getByRole("button", { name: /Fiche/i }).click();
    await page.waitForTimeout(800);
    fiche = await first.locator("text=/Sens|Définition|Definition|Contexte/i").first().isVisible().catch(() => false);
    await shot(page, "06-expression-fiche");
    await first.getByRole("button", { name: /Flow Check/i }).click();
    await page.waitForTimeout(800);
    flow = await first.locator("text=/Flow|Score|Enregistrer|Écouter|Rythme/i").first().isVisible().catch(() => false);
    await shot(page, "07-flow-check");
    const record = first.getByRole("button", { name: /^Enregistrer$|^Record$/i }).first();
    if (await record.count()) {
      await record.click();
      await page.waitForTimeout(1800);
      await first.getByRole("button", { name: /^Arrêter$|^Stop$/i }).first().click().catch(() => undefined);
      let flowFull = "";
      // Le micro synthétique de la VM émet un bip : le moteur rend un score
      // réel de 0 %, ce qui prouve que Flow Check a bien tourné. On attend le
      // verdict rendu, pas un score réussi qui exigerait une voix humaine.
      for (let i = 0; i < 90; i++) {
        await page.waitForTimeout(2000);
        flowFull = (await first.innerText()).replace(/\s+/g, " ");
        if (/Reconnaissance|Recognition|À RETRAVAILLER|Entendu|Heard/.test(flowFull)) break;
      }
      flowScored = /Reconnaissance|Recognition|À RETRAVAILLER/.test(flowFull);
      console.log("SHADOW_FLOW_SCORE", /(\d+)\s*%/.exec(flowFull)?.[1] ?? "absent");
      console.log("SHADOW_FLOW_AFTER_RECORD", flowFull.slice(0, 700));
      await shot(page, "07b-flow-after-record");
    }
    await first.getByRole("button", { name: /Ma mémoire|My memory/i }).click();
    await page.waitForTimeout(2500);
    added = await first.getByRole("button", { name: /Ma mémoire|My memory/i }).isDisabled().catch(() => false);
    await shot(page, "08-memory-toast");
    await page.goto("/app/memory", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(4000);
    memoryVisible = await page.getByText(expression, { exact: false }).first().isVisible().catch(() => false);
    await shot(page, "09-memory-page");
  }

  console.log("SHADOW_TEXT_RESULT", {
    count,
    itemCount,
    expression,
    fiche,
    flow,
    flowScored,
    added,
    memoryVisible,
    texts: texts.map((t) => t.replace(/\s+/g, " ").slice(0, 140)),
    logs: logs.slice(-50),
  });
  expect(count).toBeGreaterThan(0);
  expect(itemCount).toBeGreaterThan(0);
  expect(fiche).toBe(true);
  expect(flow).toBe(true);
  expect(flowScored).toBe(true);
  expect(memoryVisible).toBe(true);
});

test("Shadow — WAV fixture 229 s : transcription navigateur réelle", async (
  { page },
  testInfo,
) => {
  onlyWide(testInfo);
  test.setTimeout(360_000);
  const logs: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (/local-asr|shadow|transcri|pipeline|whisper|model/i.test(text)) {
      logs.push(`${msg.type()}: ${text}`);
    }
  });
  page.on("pageerror", (err) => logs.push(`pageerror: ${err.message}`));

  await openGuest(page, `ShadowWav${Date.now().toString(36).slice(-3)}`);
  await page.goto("/app/shadow", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
  await page.locator("#target-lang").selectOption("es");
  await page.getByRole("button", { name: "Fichier", exact: true }).click();
  await page
    .locator('input[type="file"][accept="video/*,audio/*"]')
    .setInputFiles("tests/fixtures/shadow-229s.wav");

  // Le lecteur audio doit être monté dès l'upload, avant même l'ASR.
  const audio = page.locator("audio").first();
  await expect(audio).toBeAttached({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  const uploadShot = await shot(page, "10-wav-uploaded");
  const volume = page.locator('input[type="range"][aria-label]').first();
  const mute = page.locator('button[aria-label="Volume"]').last();
  const volumeVisible = await volume.isVisible().catch(() => false);
  const muteVisible = await mute.isVisible().catch(() => false);
  const duration = await audio.evaluate((el) => (el as HTMLAudioElement).duration).catch(() => 0);
  await volume.fill("0.35").catch(() => undefined);
  await page.waitForTimeout(300);
  const volumeValue = await audio.evaluate((el) => (el as HTMLAudioElement).volume).catch(() => -1);
  await mute.click().catch(() => undefined);
  await page.waitForTimeout(800);
  const mutedValue = await audio.evaluate((el) => (el as HTMLAudioElement).muted).catch(() => false);
  await page.locator('button[aria-label="Réactiver le son"]').last().click().catch(() => undefined);
  await shot(page, "10b-wav-volume");

  const started = Date.now();
  let outcome = "timeout";
  let transcriptShot = "";
  while (Date.now() - started < 280_000) {
    if (await page.getByTestId("shadow-transcript-section").isVisible().catch(() => false)) {
      outcome = "transcript";
      break;
    }
    const failed = page.getByText(/Transcription indisponible|échec|impossible|n'a pas pu|ASR_FAILED/i).first();
    if (await failed.isVisible().catch(() => false)) {
      outcome = `error: ${(await failed.innerText()).slice(0, 240)}`;
      break;
    }
    const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const stage = /(Chargement du moteur[^.]{0,80}|Moteur local[^.]{0,100}|Transcription locale[^.]{0,80}|Lecture de l'audio[^.]{0,60}|Traduction locale[^.]{0,80})/.exec(body);
    if (stage && Math.floor((Date.now() - started) / 10_000) !== Math.floor((Date.now() - started - 1_000) / 10_000)) {
      console.log("SHADOW_WAV_STAGE", Math.round((Date.now() - started) / 1000), stage[1]);
    }
    await page.waitForTimeout(2000);
  }
  if (outcome === "transcript" || outcome.startsWith("error")) {
    transcriptShot = await shot(page, "11-wav-outcome");
  } else {
    transcriptShot = await shot(page, "11-wav-timeout");
  }

  let segCount = 0;
  let segTexts: string[] = [];
  if (outcome === "transcript") {
    const showAll = page.getByRole("button", { name: /Afficher tout/i }).first();
    if (await showAll.count()) await showAll.click();
    await page.waitForTimeout(500);
    const segs = page.locator("[data-seg-id]");
    segCount = await segs.count();
    segTexts = await segs.allInnerTexts();
    transcriptShot = await shot(page, "12-wav-transcript");
    const lastSeg = page.locator("[data-seg-id]").last();
    await lastSeg.click();
    await page.waitForTimeout(900);
    const seekTime = await audio.evaluate((el) => (el as HTMLAudioElement).currentTime).catch(() => -1);
    const active = await page
      .locator('[data-seg-id][data-active="true"]')
      .innerText()
      .catch(() => "");
    console.log("SHADOW_WAV_SEEK", { seekTime, active: active.replace(/\s+/g, " ").slice(0, 120) });
    expect(seekTime).toBeGreaterThan(190);
    await shot(page, "13-wav-seek");
  }

  console.log("SHADOW_WAV_RESULT", {
    outcome,
    elapsedSeconds: Math.round((Date.now() - started) / 1000),
    duration,
    volumeVisible,
    muteVisible,
    volumeValue,
    mutedValue,
    segCount,
    segTexts: segTexts.map((t) => t.replace(/\s+/g, " ").slice(0, 140)),
    shots: [uploadShot, transcriptShot],
    logs: logs.slice(-80),
  });

  expect(volumeVisible).toBe(true);
  expect(volumeValue).toBeGreaterThan(0.2);
  expect(mutedValue).toBe(true);
  expect(duration).toBeGreaterThan(200);
  expect(outcome).toBe("transcript");
  expect(segCount).toBeGreaterThan(0);
});

test("Shadow — voix anglaise réelle (11 s) : transcription, horodatage, traduction", async (
  { page },
  testInfo,
) => {
  onlyWide(testInfo);
  test.setTimeout(180_000);
  const logs: string[] = [];
  page.on("console", (msg) => {
    const text = msg.text();
    if (/local-asr|shadow|transcri|pipeline|whisper|model/i.test(text)) {
      logs.push(`${msg.type()}: ${text}`);
    }
  });
  page.on("pageerror", (err) => logs.push(`pageerror: ${err.message}`));

  await openGuest(page, `ShadowVoice${Date.now().toString(36).slice(-3)}`);
  await page.goto("/app/shadow", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
  await page.locator("#target-lang").selectOption("es");
  await page.getByRole("button", { name: "Fichier", exact: true }).click();
  await page
    .locator('input[type="file"][accept="video/*,audio/*"]')
    .setInputFiles("tests/fixtures/speech-en.wav");

  await expect(page.getByTestId("shadow-transcript-section")).toBeVisible({
    timeout: 120_000,
  });
  await page.waitForTimeout(3000);
  const showAll = page.getByRole("button", { name: /Afficher tout/i }).first();
  if (await showAll.count()) await showAll.click();
  await page.waitForTimeout(500);
  const segs = page.locator("[data-seg-id]");
  const count = await segs.count();
  const texts = count ? await segs.allInnerTexts() : [];
  const first = segs.first();
  await first.click();
  await page.waitForTimeout(800);
  const original = await page.getByTestId("shadow-active-original").innerText().catch(() => "");
  const translation = await page
    .getByTestId("shadow-active-translation")
    .innerText()
    .catch(() => "");
  const seekTime = await page
    .locator("audio")
    .first()
    .evaluate((el) => (el as HTMLAudioElement).currentTime)
    .catch(() => -1);
  await shot(page, "14-speech-en");

  console.log("SHADOW_SPEECH_RESULT", {
    count,
    texts: texts.map((t) => t.replace(/\s+/g, " ").slice(0, 160)),
    original,
    translation,
    seekTime,
    logs: logs.slice(-40),
    shot: "artifacts/shadow/14-speech-en.png",
  });
  expect(count).toBeGreaterThan(0);
  expect(texts.join(" ")).toMatch(/[A-Za-z]{3,}/);
  expect(original.trim().length).toBeGreaterThan(2);
  expect(translation.trim().length).toBeGreaterThan(2);
  expect(translation).not.toBe(original);
  expect(seekTime).toBeLessThan(5);
});
