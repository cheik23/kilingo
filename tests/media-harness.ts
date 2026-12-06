/**
 * BANC MÉDIA RÉEL — Playwright charge cette page dans Chromium.
 *
 * Il branche la VRAIE horloge (`attachMediaClock`) et le VRAI moteur de
 * timeline (`buildTimeline`/`segmentAt`) sur un élément `<audio>` qui lit
 * un WAV déterministe de 3 min 49. Les sous-titres sont parsés depuis le
 * SRT du fixture par le VRAI `parseSubtitles`.
 *
 * Ce banc ne remplace pas le média de l'utilisateur (absent du workspace) :
 * c'est un média de test reproductible, et les bips sont des repères
 * audibles pour vérifier la correspondance son ↔ texte.
 */
import { attachMediaClock } from "../src/lib/mediaClock";
import {
  auditTimeline,
  buildTimeline,
  heldSegmentAt,
  segmentAt,
  translationState,
} from "../src/lib/subtitleTimeline";
import { parseSubtitles } from "../src/lib/subtitleParse";
import mediaUrl from "./fixtures/shadow-229s.wav?url";
import srtUrl from "./fixtures/shadow-229s.srt?url";

type Harness = {
  seek: (t: number) => void;
  play: () => Promise<void>;
  pause: () => void;
  rate: (r: number) => void;
  state: () => {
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
};

declare global {
  interface Window {
    __harness: Harness;
  }
}

const $ = <T extends HTMLElement>(id: string): T => {
  const el =
    document.getElementById(id) ??
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!el) throw new Error(`#${id} introuvable`);
  return el as T;
};

function clock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

async function main() {
  const media = $<HTMLAudioElement>("media");
  const root = $<HTMLElement>("root");
  const originalEl = $("original");
  const translationEl = $("translation");
  const missingEl = $<HTMLElement>("missing");

  const srt = await fetch(srtUrl).then((r) => r.text());
  const parsed = parseSubtitles(srt);

  // Traductions de test : toutes présentes SAUF le cue 5 (2:24), qui doit
  // afficher explicitement « Traduction indisponible ».
  const translations = [
    "We start at the beginning",
    "Ten seconds later",
    "Fifty-nine seconds",
    "One minute thirty-three",
    "Two minutes nine",
    "",
    "The end of the media",
  ];

  const timeline = buildTimeline(
    parsed.segments.map((seg, i) => ({
      id: i,
      start: seg.start,
      end: seg.end,
      originalText: seg.text,
      translatedText: translations[i] ?? "",
    })),
  );

  const audit = auditTimeline(timeline);
  $("segments").textContent = String(timeline.segments.length);
  $("quality").textContent = `${audit.healthy ? "sain" : "ajusté"} · ${audit.gaps} trou(s) · ${audit.overlaps} chevauchement(s)`;

  media.src = mediaUrl;
  media.load();

  const render = (state: { time: number; paused: boolean; ended: boolean; rate: number; buffering: boolean; errorCode: number | null; duration: number }) => {
    const active =
      segmentAt(timeline, state.time) ??
      (state.paused ? heldSegmentAt(timeline, state.time) : undefined);
    const tr = active ? translationState(active) : null;

    root.dataset.activeId = active ? String(active.id) : "";
    root.dataset.time = state.time.toFixed(2);
    root.dataset.paused = String(state.paused);
    root.dataset.ended = String(state.ended);
    root.dataset.rate = String(state.rate);
    root.dataset.buffering = String(state.buffering);

    $("time").textContent = clock(state.time);
    $("duration").textContent = clock(state.duration || timeline.duration);
    $("rate").textContent = `${state.rate}×`;
    $("active-id").textContent = active ? String(active.id) : "—";
    originalEl.textContent = active ? active.originalText : "—";
    translationEl.textContent =
      tr === "available" ? (active?.translatedText ?? "—") : tr ? "Traduction indisponible" : "—";
    missingEl.hidden = tr !== "missing";
    $("error").textContent = state.errorCode === null ? "aucune" : String(state.errorCode);
  };

  attachMediaClock(media, render);
  $("play").addEventListener("click", () => void media.play().catch(() => undefined));

  window.__harness = {
    seek: (t) => {
      media.currentTime = Math.max(0, Math.min(timeline.duration, t));
    },
    play: () => media.play(),
    pause: () => media.pause(),
    rate: (r) => {
      media.playbackRate = r;
    },
    state: () => ({
      time: media.currentTime,
      duration: Number.isFinite(media.duration) ? media.duration : 0,
      paused: media.paused,
      ended: media.ended,
      rate: media.playbackRate,
      activeId: root.dataset.activeId ?? "",
      original: originalEl.textContent ?? "",
      translation: translationEl.textContent ?? "",
      missing: !missingEl.hidden,
    }),
  };

  const ready = $("ready");
  if (media.readyState >= 1) {
    ready.textContent = "ready";
  } else {
    media.addEventListener("loadedmetadata", () => {
      ready.textContent = "ready";
    }, { once: true });
    media.addEventListener("error", () => {
      ready.textContent = `error:${media.error?.code ?? "unknown"}`;
    }, { once: true });
  }
}

void main();
