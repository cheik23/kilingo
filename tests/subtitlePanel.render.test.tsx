import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SubtitlePanel } from "@/components/learner/SubtitlePanel";
import { LanguageProvider } from "@/lib/i18n";
import type { Subtitle } from "@/convex/subtitles";

const SUBTITLES: Subtitle[] = [
  {
    id: 1,
    start: 0,
    end: 4,
    originalText: "first line",
    translatedText: "première ligne",
    isSlang: false,
    translationStatus: "available",
  },
  {
    id: 2,
    start: 10,
    end: 14,
    originalText: "second line",
    translatedText: "deuxième ligne",
    isSlang: false,
    translationStatus: "available",
  },
];

function render(paused: boolean, onSeek?: (seconds: number) => void) {
  return renderToStaticMarkup(
    <LanguageProvider>
      <SubtitlePanel
        subtitles={SUBTITLES}
        currentTime={6}
        language="en"
        paused={paused}
        onSeek={onSeek}
      />
    </LanguageProvider>,
  );
}

function buttonWithTestId(markup: string, testId: string): string {
  const match = markup.match(
    new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`),
  );
  return match?.[0] ?? "";
}

describe("SubtitlePanel — rendu réel", () => {
  test("en pause dans un trou, la dernière phrase entendue reste affichée", () => {
    const paused = render(true);
    expect(paused).toContain('data-active-segment="1"');
    expect(paused).toContain('data-testid="shadow-active-original"');
    expect(paused).toContain(">first<");
    expect(paused).toContain(">line<");
    expect(paused).not.toContain(">second<");
  });

  test("en lecture dans un trou, aucune ancienne phrase n'est affichée", () => {
    const playing = render(false);
    expect(playing).not.toContain('data-active-segment="1"');
    expect(playing).not.toContain(">first<");
    expect(playing).not.toContain(">second<");
  });

  test("ShadowView branche paused/onSeek sur le panneau progressif", async () => {
    const source = await Bun.file(
      "src/components/learner/ShadowView.tsx",
    ).text();
    const mount = source.match(/<SubtitlePanel[\s\S]*?\/>/)?.[0] ?? "";
    expect(mount).toContain("paused={playbackPaused}");
    expect(mount).toContain("onSeek={seekTo}");
  });

  test("avec onSeek, précédent/suivant sont actifs ; sans onSeek, désactivés", () => {
    const enabled = render(true, () => {});
    const disabled = render(true);
    for (const id of ["subtitle-prev", "subtitle-next"]) {
      expect(buttonWithTestId(enabled, id)).not.toBe("");
      // `disabled:opacity-30` est une classe, pas l'attribut disabled.
      expect(buttonWithTestId(enabled, id)).not.toMatch(/\sdisabled=""/);
      expect(buttonWithTestId(disabled, id)).toMatch(/\sdisabled=""/);
    }
  });
});
