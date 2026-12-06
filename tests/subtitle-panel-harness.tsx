import { useState } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "../src/lib/i18n";
import { SubtitlePanel } from "../src/components/learner/SubtitlePanel";
import type { Subtitle } from "../src/convex/subtitles";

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
    isSlang: true,
    translationStatus: "available",
  },
];

declare global {
  interface Window {
    __panel: {
      time: number;
      paused: boolean;
    };
    __lastSeek: number | null;
  }
}

function App() {
  const [paused, setPaused] = useState(true);
  const [time, setTime] = useState(6);
  window.__panel = { time, paused };
  window.__lastSeek ??= null;

  return (
    <LanguageProvider>
      <button
        type="button"
        data-testid="panel-toggle"
        onClick={() => setPaused((p) => !p)}
      >
        {paused ? "play" : "pause"}
      </button>
      <button type="button" data-testid="panel-gap" onClick={() => setTime(6)}>
        gap
      </button>
      <SubtitlePanel
        subtitles={SUBTITLES}
        currentTime={time}
        language="en"
        paused={paused}
        onSeek={(seconds) => {
          window.__lastSeek = seconds;
          setTime(seconds);
        }}
      />
    </LanguageProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
