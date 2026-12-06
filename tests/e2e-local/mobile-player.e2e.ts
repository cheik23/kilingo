import { expect, test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { openGuest } from "./guestSession";

const WIDTHS = [320, 360, 375, 390, 414] as const;
const OUT = "artifacts/mobile";

test("lecteur mobile réel — Shadow après import du fixture", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "w320", "mesures exécutées une seule fois");
  test.setTimeout(240_000);
  mkdirSync(OUT, { recursive: true });

  await openGuest(page, `Mobile${Date.now().toString(36).slice(-4)}`);
  await page.goto("/app/shadow", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });

  // Le fixture EST le média réellement importé (229 s). Aucun média externe,
  // aucune clé Deezer/YouTube : on teste le lecteur du produit sur un fichier
  // local réellement téléversé et servi par Convex.
  const input = page.locator('input[type="file"]').first();
  await input.setInputFiles("tests/fixtures/shadow-229s.wav");

  const player = page.getByTestId("shadow-uploaded-player");
  await expect(player).toBeVisible({ timeout: 120_000 });
  await expect(page.locator("audio, video").first()).toBeAttached();

  const results: Array<Record<string, unknown>> = [];

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(350);

    const metrics = await page.evaluate(() => {
      const player = document.querySelector('[data-testid="shadow-uploaded-player"]');
      const media = document.querySelector("audio, video") as HTMLMediaElement | null;
      const slider = document.querySelector('input[type="range"][aria-label="Volume"]');
      const buttons = Array.from(document.querySelectorAll("button"));
      const volumeButton = buttons.find((b) =>
        /volume|réactiver le son|unmute|couper/i.test(b.getAttribute("aria-label") ?? ""),
      );
      const playButton = buttons.find((b) =>
        /lecture|pause|play/i.test(b.getAttribute("aria-label") ?? ""),
      );
      const rect = player?.getBoundingClientRect();
      return {
        viewport: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        playerVisible: Boolean(rect && rect.width > 0 && rect.height > 0),
        playerWidth: rect?.width ?? 0,
        playerRight: rect?.right ?? 0,
        mediaTag: media?.tagName ?? null,
        mediaReadyState: media?.readyState ?? null,
        sliderPresent: Boolean(slider),
        sliderVisible: Boolean(slider && (slider as HTMLElement).getBoundingClientRect().width > 0),
        volumeButtonLabel: volumeButton?.getAttribute("aria-label") ?? null,
        volumeButtonVisible: Boolean(
          volumeButton && (volumeButton as HTMLElement).getBoundingClientRect().width > 0,
        ),
        playButtonLabel: playButton?.getAttribute("aria-label") ?? null,
        playButtonVisible: Boolean(
          playButton && (playButton as HTMLElement).getBoundingClientRect().width > 0,
        ),
        muteIconPresent: Boolean(
          volumeButton?.querySelector("svg") && (volumeButton?.querySelector("svg") as SVGElement),
        ),
      };
    });

    // Lecture/pause réelle : un clic doit changer l'état, pas seulement peindre
    // une icône. Le média est déjà prêt (readyState 4 dans les mesures).
    const play = player.getByRole("button", { name: /^(Lecture|Pause)$/ }).first();
    const playBefore = await play.getAttribute("aria-label");
    await play.click();
    await page.waitForTimeout(250);
    const playAfter = await play.getAttribute("aria-label");
    await play.click();
    await page.waitForTimeout(150);
    const playToggled = playBefore !== playAfter;

    const volumeSlider = page.locator('input[type="range"][aria-label="Volume"]');
    await volumeSlider.fill("0.35");
    const sliderChangedTo = await volumeSlider.inputValue();
    const audioVolumeAfterSlider = await page
      .locator("audio")
      .evaluate((el) => (el as HTMLAudioElement).volume);

    const mute = page.getByRole("button", { name: /^(Volume|Réactiver le son|Muet)$/ }).first();
    const before = await mute.getAttribute("aria-label");
    await mute.click();
    await page.waitForTimeout(200);
    const after = await mute.getAttribute("aria-label");
    const sliderValue = await page
      .locator('input[type="range"][aria-label="Volume"]')
      .inputValue()
      .catch(() => null);
    const audioMutedWhenMuted = await page
      .locator("audio")
      .evaluate((el) => (el as HTMLAudioElement).muted);
    await mute.click();
    await page.waitForTimeout(150);

    await page.screenshot({
      path: `${OUT}/shadow-player-${width}.png`,
      fullPage: true,
    });

    results.push({
      width,
      ...metrics,
      muteLabelBefore: before,
      muteLabelAfter: after,
      volumeSliderValueWhenMuted: sliderValue,
      muteToggled: before !== after || sliderValue === "0",
      playToggled,
      sliderChangedTo,
      audioVolumeAfterSlider,
      audioMutedWhenMuted,
      screenshot: `${OUT}/shadow-player-${width}.png`,
    });
    console.log(`[${width}px]`, JSON.stringify(results.at(-1)));
  }

  writeFileSync(`${OUT}/metrics.json`, JSON.stringify(results, null, 2));

  for (const result of results) {
    expect(result.playerVisible, `${result.width}px : lecteur absent`).toBe(true);
    expect(result.sliderPresent, `${result.width}px : curseur de volume absent`).toBe(true);
    expect(result.sliderVisible, `${result.width}px : curseur de volume masqué`).toBe(true);
    expect(result.volumeButtonVisible, `${result.width}px : bouton volume masqué`).toBe(true);
    expect(result.playButtonVisible, `${result.width}px : bouton lecture masqué`).toBe(true);
    expect(result.playToggled, `${result.width}px : lecture/pause inopérant`).toBe(true);
    expect(result.sliderChangedTo, `${result.width}px : curseur de volume inopérant`).toBe("0.35");
    expect(result.audioVolumeAfterSlider, `${result.width}px : volume audio non appliqué`).toBeCloseTo(0.35, 2);
    expect(result.audioMutedWhenMuted, `${result.width}px : mute audio non appliqué`).toBe(true);
    expect(result.horizontalOverflow, `${result.width}px : débordement horizontal`).toBe(false);
  }
});
