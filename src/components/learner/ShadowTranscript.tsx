import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ListMusic, LocateFixed } from "lucide-react";
import type { Subtitle } from "@/convex/subtitles";
import { formatTimestamp } from "@/convex/subtitles";
import {
  buildTimeline,
  heldSegmentAt,
  segmentAt,
  translationState,
} from "@/lib/subtitleTimeline";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { SubtitlePanel } from "./SubtitlePanel";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════════
   SECTION « SOUS-TITRES » DE SHADOW

   Composition compacte demandée par la refonte mobile :
     · la phrase active + sa traduction, toujours visibles (SubtitlePanel) ;
     · une fenêtre de trois phrases (précédente / active / suivante) pour
       relire le contexte sans quitter le lecteur ;
     · « Toutes les phrases » dépliable, avec défilement automatique
       DÉSACTIVABLE — le défilement suit le temps réel, ne saute jamais
       brutalement et ne déplace pas la lecture (aucun pause/seek caché).

   Aucune traduction n'est recopiée : une ligne sans traduction affiche
   « Traduction indisponible ». Cliquer une phrase déplace le lecteur au
   début de CETTE phrase.
   ═══════════════════════════════════════════════════════════════════════ */

const AUTOSCROLL_KEY = "shadow.autoscroll";

function loadAutoScroll(): boolean {
  try {
    return localStorage.getItem(AUTOSCROLL_KEY) !== "off";
  } catch {
    return true;
  }
}

export function ShadowTranscript({
  subtitles,
  currentTime,
  language,
  paused,
  onSeek,
  toolbar,
  sideBySide = false,
  className,
}: {
  subtitles: Subtitle[];
  currentTime: number;
  language: string;
  paused: boolean;
  onSeek?: (seconds: number) => void;
  /** Sélecteur de langue cible + import SRT/VTT, fournis par ShadowView. */
  toolbar?: ReactNode;
  /** Vue côte à côte (desktop) — préférence existante conservée. */
  sideBySide?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const timeline = useMemo(() => buildTimeline(subtitles), [subtitles]);
  const [autoScroll, setAutoScroll] = useState(loadAutoScroll);
  const [expanded, setExpanded] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  const active = useMemo(() => {
    const direct = segmentAt(timeline, currentTime);
    if (direct) return direct;
    return paused ? heldSegmentAt(timeline, currentTime) : undefined;
  }, [timeline, currentTime, paused]);

  // Fenêtre de contexte autour du segment actif (3 lignes max).
  const windowSegments = useMemo(() => {
    if (timeline.segments.length === 0) return [];
    const idx = active ? active.index : -1;
    if (idx < 0) return timeline.segments.slice(0, 3);
    const from = Math.max(0, idx - 1);
    return timeline.segments.slice(from, Math.min(timeline.segments.length, from + 3));
  }, [timeline, active]);

  const visible = expanded ? timeline.segments : windowSegments;

  // Défilement automatique : on déplace le CONTENEUR, jamais la page, et
  // seulement si l'utilisateur l'a demandé.
  useEffect(() => {
    if (!autoScroll || !expanded) return;
    const container = listRef.current;
    if (!container || !active) return;
    const row = container.querySelector<HTMLElement>(
      `[data-seg-id="${active.id}"]`,
    );
    if (!row) return;
    // `offsetTop` est relatif au parent positionné (pas forcément le
    // conteneur) : sur une longue liste, cela pouvait défiler au mauvais
    // endroit. On calcule la position relative au conteneur.
    const rowRect = row.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const top =
      rowRect.top -
      containerRect.top +
      container.scrollTop -
      container.clientHeight / 2 +
      row.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, top),
      behavior: "smooth",
    });
  }, [active?.id, autoScroll, expanded, active]);

  const toggleAutoScroll = () => {
    setAutoScroll((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTOSCROLL_KEY, next ? "on" : "off");
      } catch {
        /* best effort */
      }
      return next;
    });
  };

  return (
    <section
      aria-label={t("shadow.subtitles")}
      className={cn("space-y-2.5", className)}
      data-testid="shadow-transcript-section"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-mono text-[0.6875rem] tracking-[0.18em] text-gold uppercase">
          <span className="flex size-5 items-center justify-center rounded-full border border-gold/40 bg-gold/10 font-sans text-[0.625rem] font-bold">
            B
          </span>
          {t("shadow.subtitles")}
          <span className="font-sans text-[0.625rem] tracking-normal text-ink-3 normal-case">
            {timeline.segments.length} segment{timeline.segments.length > 1 ? "s" : ""}
          </span>
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">{toolbar}</div>
      </div>

      <SubtitlePanel
        subtitles={subtitles}
        currentTime={currentTime}
        language={language}
        paused={paused}
        onSeek={onSeek}
      />

      {timeline.segments.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-noir-2/60">
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="flex shrink-0 items-center gap-1.5 text-xs font-medium whitespace-nowrap text-ink-2 transition-colors hover:text-gold"
            >
              <ChevronDown
                className={cn("size-3.5 shrink-0 transition-transform", expanded && "rotate-180")}
              />
              {expanded ? t("shadow.hideAll") : t("shadow.showAll")}
              <span className="hidden text-ink-3 min-[400px]:inline">
                · {t("shadow.allLines")}
              </span>
            </button>
            <button
              type="button"
              onClick={toggleAutoScroll}
              aria-pressed={autoScroll}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.625rem] whitespace-nowrap transition-colors",
                autoScroll
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : "border-white/10 text-ink-3 hover:text-ink",
              )}
            >
              <LocateFixed className="size-3" />
              {t("shadow.autoScroll")}
              <span
                aria-hidden
                className={cn(
                  "ms-0.5 h-2 w-3.5 rounded-full transition-colors",
                  autoScroll ? "bg-gold" : "bg-white/15",
                )}
              />
            </button>
          </div>

          <div
            ref={listRef}
            className={cn(
              "space-y-1.5 overflow-y-auto px-2 pb-2",
              expanded ? "max-h-[46vh]" : "max-h-none",
            )}
            data-testid="shadow-transcript-list"
          >
            {visible.map((seg) => {
              const isActive = active?.id === seg.id;
              const tr = translationState(seg);
              return (
                <button
                  key={seg.id}
                  type="button"
                  data-seg-id={seg.id}
                  data-active={isActive ? "true" : "false"}
                  onClick={() => onSeek?.(seg.start)}
                  disabled={!onSeek}
                  title={onSeek ? tx("Aller à ce moment") : undefined}
                  className={cn(
                    "block w-full rounded-xl border px-3 py-2 text-start transition-colors",
                    isActive
                      ? "border-gold/60 bg-gold/10"
                      : "border-transparent hover:border-white/10 hover:bg-white/[0.03]",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[0.5625rem] text-ink-3">
                      {formatTimestamp(seg.start)}
                    </span>
                    {seg.isSlang && (
                      <span className="rounded-full bg-gold/15 px-1.5 py-0.5 font-mono text-[0.5rem] tracking-wider text-gold uppercase">
                        {t("shadow.slangBadge")}
                      </span>
                    )}
                    {tr !== "available" && (
                      <span className="ms-auto rounded-full border border-amber-400/25 px-1.5 py-0.5 text-[0.5625rem] text-amber-200/80">
                        {t("shadow.translationMissing")}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "mt-1 block",
                      sideBySide && "lg:grid lg:grid-cols-2 lg:items-start lg:gap-4",
                    )}
                  >
                    <span className="block text-[0.8125rem] leading-snug font-medium text-ink">
                      {seg.originalText}
                    </span>
                    {tr === "available" ? (
                      <span className="mt-0.5 block text-[0.8125rem] leading-snug text-ink-2 lg:mt-0">
                        {seg.translatedText}
                      </span>
                    ) : (
                      <span className="mt-0.5 block text-[0.75rem] text-amber-200/60 italic lg:mt-0">
                        {t("shadow.translationMissing")}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {!expanded && timeline.segments.length > windowSegments.length && (
            <p className="border-t border-white/5 px-3 py-1.5 text-center font-mono text-[0.5625rem] text-ink-3">
              <ListMusic className="me-1 inline size-3" aria-hidden />
              {windowSegments.length} / {timeline.segments.length}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
