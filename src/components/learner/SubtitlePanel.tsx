import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Languages,
} from "lucide-react";
import { formatTimestamp, type Subtitle } from "@/convex/subtitles";
import {
  buildTimeline,
  heldSegmentAt,
  nextSegment,
  previousSegment,
  segmentAt,
  translationState,
} from "@/lib/subtitleTimeline";
import { SpeakButton } from "./SpeakButton";
import { resolveInLang, type DictEntry } from "@/lib/dictionary";
import { displayContext } from "@/lib/pedagogicalContext";
import { loadDefLang, uiLangMeta, useI18n, type UiLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/* ═══════════════════════════════════════════════════════════════════════
   PANNEAU DE SOUS-TITRES — compact, synchronisé, honnête

   Une seule phrase à l'écran (celle qui est prononcée), sa traduction
   immédiatement dessous, les mots cliquables pour une définition inline.
   La phrase active vient de `subtitleTimeline` — recherche binaire sur le
   `currentTime` RÉEL du lecteur, aucun intervalle indépendant.

   Trois corrections de fond par rapport à l'ancien panneau :
     · plus de « hold » de 3 s après la fin d'un segment : dans un trou,
       l'écran ne montre plus une phrase déjà terminée (l'ancienne
       traduction ne correspondait alors plus au son) ;
     · une traduction absente affiche « Traduction indisponible » — jamais
       l'original recopié dans la colonne traduction ;
     · les boutons phrase précédente / suivante déplacent réellement le
       lecteur (`onSeek`) sans le mettre en pause.
   ═══════════════════════════════════════════════════════════════════════ */

type WordState = "past" | "current" | "future";

const PUNCT_RE = /[«».,!?;:…()[\]{}"'’“”]/g;

function stripPunct(w: string): string {
  return w.replace(PUNCT_RE, "");
}

/* ── Définition inline (accordéon, un seul mot déplié à la fois) ─────── */

function WordDefinition({
  entry,
  loading,
  fallback,
}: {
  entry: DictEntry | null;
  loading: boolean;
  fallback: boolean;
}) {
  const { t } = useI18n();
  if (loading) {
    return (
      <div className="ln-accordion mt-2 space-y-1.5 rounded-lg border border-white/5 bg-white/[0.02] p-3">
        <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
        <div className="h-3 w-full animate-pulse rounded bg-white/10" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-white/10" />
      </div>
    );
  }
  if (!entry) {
    return (
      <div className="ln-accordion mt-2 rounded-lg border border-white/5 bg-white/[0.02] p-3">
        <p className="text-xs text-ink-3">{t("errors.defNote")}</p>
      </div>
    );
  }
  return (
    <div className="ln-accordion mt-2 space-y-1.5 rounded-lg border border-white/5 bg-white/[0.02] p-3">
      <p className="text-sm leading-relaxed text-ink">
        <span className="me-1.5">📖</span>
        <span className="font-medium text-gold">{entry.expression}</span>
        <span className="mx-1.5 text-ink-3">—</span>
        {entry.meaning}
      </p>
      {fallback && <p className="text-[0.625rem] text-ink-3">{t("errors.defNote")}</p>}
      {entry.example && (
        <p className="text-xs italic text-ink-2">{entry.example}</p>
      )}
      {(() => {
        const shownContext = displayContext(entry.context);
        if (!shownContext && !entry.region && !entry.register) return null;
        return (
          <p className="font-mono text-[0.625rem] text-ink-3">
            {shownContext}
            {shownContext && (entry.region || entry.register) ? " · " : ""}
            {entry.region}
            {entry.region && entry.register ? " · " : ""}
            {entry.register}
          </p>
        );
      })()}
    </div>
  );
}

function KaraokeWords({
  text,
  progress,
  realIndex,
  knownKeys,
  expandedWord,
  onWordClick,
}: {
  text: string;
  progress: number;
  realIndex: number | null;
  knownKeys: Set<string>;
  expandedWord: string | null;
  onWordClick: (word: string) => void;
}) {
  const tokens = useMemo(() => text.split(/(\s+)/).filter(Boolean), [text]);
  const words = useMemo(
    () => tokens.filter((t) => !/^\s+$/.test(t)),
    [tokens],
  );
  if (words.length === 0) return null;

  const activeIndex =
    realIndex !== null
      ? Math.min(realIndex, words.length - 1)
      : Math.floor(Math.min(1, Math.max(0, progress)) * words.length);

  return (
    <p className="font-mono text-[0.9375rem] leading-relaxed sm:text-base" data-testid="shadow-active-original">
      {tokens.map((token, i) => {
        if (/^\s+$/.test(token)) return token;
        const wordIndex = tokens
          .slice(0, i)
          .filter((t) => !/^\s+$/.test(t)).length;
        const state: WordState =
          wordIndex < activeIndex
            ? "past"
            : wordIndex === activeIndex
              ? "current"
              : "future";
        const cleaned = stripPunct(token);
        const isKnown = cleaned.length > 1 && knownKeys.has(cleaned.toLowerCase());
        const isExpanded = expandedWord === token;
        const cls =
          state === "past"
            ? "ln-word-past"
            : state === "current"
              ? "ln-word-current"
              : "ln-word-future";
        return (
          <button
            key={`${i}-${wordIndex}`}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onWordClick(token);
            }}
            className={`${cls} rounded-sm transition-colors hover:text-gold ${
              isKnown
                ? "underline decoration-gold/40 decoration-dotted underline-offset-4"
                : ""
            } ${isExpanded ? "bg-gold/10" : ""}`}
          >
            {token}
          </button>
        );
      })}
    </p>
  );
}

function ContextAccordion({ context }: { context?: string }) {
  const [open, setOpen] = useState(false);
  const shown = displayContext(context);
  if (!shown) return null;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 font-mono text-[0.625rem] tracking-wider text-gold/80 uppercase transition-colors hover:text-gold"
      >
        <ChevronDown
          className={`size-3 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
        Définition
      </button>
      {open && (
        <div className="ln-accordion mt-1.5 text-xs leading-relaxed text-ink-2">
          {shown}
        </div>
      )}
    </div>
  );
}

export function SubtitlePanel({
  subtitles,
  currentTime,
  language,
  paused = false,
  onSeek,
  className = "",
}: {
  subtitles: Subtitle[];
  currentTime: number;
  language: string;
  /** En pause, on garde la phrase entendue ; en lecture, jamais. */
  paused?: boolean;
  /** Déplace le lecteur (phrase précédente / suivante). */
  onSeek?: (seconds: number) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const timeline = useMemo(() => buildTimeline(subtitles), [subtitles]);

  // Le segment vient du TEMPS RÉEL. En pause seulement, on maintient la
  // dernière phrase commencée (l'utilisateur vient de l'entendre) ; jamais
  // pendant la lecture, où cela afficherait une phrase obsolète.
  const active = useMemo(() => {
    const direct = segmentAt(timeline, currentTime);
    if (direct) return direct;
    return paused ? heldSegmentAt(timeline, currentTime) : undefined;
  }, [timeline, currentTime, paused]);

  const prev = useMemo(
    () => previousSegment(timeline, currentTime),
    [timeline, currentTime],
  );
  const next = useMemo(
    () => nextSegment(timeline, currentTime),
    [timeline, currentTime],
  );

  const progress = active
    ? Math.min(
        1,
        Math.max(
          0,
          (currentTime - active.start) /
            Math.max(0.001, active.effectiveEnd - active.start),
        ),
      )
    : 0;

  const activeWordIndex = useMemo(() => {
    const ws = active?.words;
    if (ws && ws.length > 0) {
      const t = currentTime;
      if (t < ws[0].start) return -1;
      for (let i = ws.length - 1; i >= 0; i--) {
        if (t >= ws[i].start) return i;
        if (t < ws[i].end) return i - 1;
      }
    }
    return null;
  }, [active, currentTime]);

  /* Mots connus en base locale (soulignement pointillé). */
  const [knownKeys, setKnownKeys] = useState<Set<string>>(new Set());
  const activeText = active?.originalText ?? "";
  const activeId = active?.id ?? null;
  useEffect(() => {
    if (!activeText) {
      setKnownKeys(new Set());
      return;
    }
    const words = activeText
      .split(/\s+/)
      .map((w) => stripPunct(w).toLowerCase())
      .filter((w) => w.length > 1);
    if (words.length === 0) {
      setKnownKeys(new Set());
      return;
    }
    let cancelled = false;
    fetchKnown(words).then((keys) => {
      if (!cancelled) setKnownKeys(keys);
    });
    return () => {
      cancelled = true;
    };
  }, [activeId, activeText]);

  /* Définition inline — un seul mot déplié à la fois. */
  const [expandedWord, setExpandedWord] = useState<string | null>(null);
  const [wordEntry, setWordEntry] = useState<DictEntry | null>(null);
  const [wordFallback, setWordFallback] = useState(false);
  const [wordLoading, setWordLoading] = useState(false);

  const handleWordClick = (word: string) => {
    if (expandedWord === word) {
      setExpandedWord(null);
      setWordEntry(null);
      return;
    }
    setExpandedWord(word);
    setWordEntry(null);
    setWordFallback(false);
    setWordLoading(true);
    resolveInLang(stripPunct(word), language, loadDefLang())
      .then((res) => {
        setWordEntry(res?.entry ?? null);
        setWordFallback(res?.fallback ?? false);
        setWordLoading(false);
      })
      .catch(() => {
        setWordEntry(null);
        setWordFallback(false);
        setWordLoading(false);
      });
  };

  const status = active ? translationState(active) : null;
  const targetCode = (active?.targetLang ?? "").trim();
  const targetMeta = targetCode ? uiLangMeta(targetCode as UiLang) : null;
  const empty = timeline.segments.length === 0;

  return (
    <section
      aria-label="Sous-titres synchronisés"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/10 bg-noir-2 p-4 sm:p-5",
        className,
      )}
      data-testid="shadow-subtitle-panel"
      data-sync-time={currentTime.toFixed(2)}
      data-active-segment={active?.id ?? ""}
    >
      {/* Barre de progression du segment : repère visuel du karaoké. */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.5 bg-white/5"
      >
        <div
          className="h-full bg-gradient-to-r from-gold-strong to-gold-soft transition-[width] duration-150"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="shrink-0 font-mono text-[0.625rem] tracking-[0.18em] whitespace-nowrap text-ink-3 uppercase">
            {t("shadow.subtitles")}
          </span>
          {active && (
            <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[0.625rem] text-ink-3">
              {formatTimestamp(active.start)} → {formatTimestamp(active.effectiveEnd)}
            </span>
          )}
          {active?.isSlang && (
            <span className="rounded-full bg-gold/15 px-2 py-0.5 font-mono text-[0.5625rem] font-semibold tracking-wider text-gold uppercase">
              argot
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            data-testid="subtitle-prev"
            onClick={() => prev && onSeek?.(prev.start)}
            disabled={!prev || !onSeek}
            aria-label={t("shadow.previousLine")}
            className="flex size-9 items-center justify-center rounded-full border border-white/10 text-ink-2 transition-colors hover:border-gold/40 hover:text-gold disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            data-testid="subtitle-next"
            onClick={() => next && onSeek?.(next.start)}
            disabled={!next || !onSeek}
            aria-label={t("shadow.nextLine")}
            className="flex size-9 items-center justify-center rounded-full border border-white/10 text-ink-2 transition-colors hover:border-gold/40 hover:text-gold disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {active ? (
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="mt-3 flex items-start justify-between gap-3"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <KaraokeWords
                text={active.originalText}
                progress={progress}
                realIndex={activeWordIndex}
                knownKeys={knownKeys}
                expandedWord={expandedWord}
                onWordClick={handleWordClick}
              />

              {status === "available" ? (
                <p
                  className="font-sans text-base leading-snug font-medium text-ink sm:text-lg"
                  data-testid="shadow-active-translation"
                >
                  {active.translatedText}
                </p>
              ) : status === "pending" ? (
                <p className="text-sm text-ink-3 italic" data-testid="shadow-translation-pending">
                  {t("shadow.translationPending")}
                </p>
              ) : (
                <p
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/5 px-2.5 py-1 text-xs text-amber-200/90"
                  data-testid="shadow-translation-missing"
                >
                  <Languages className="size-3.5 shrink-0" aria-hidden />
                  {t("shadow.translationMissing")}
                  {targetMeta && (
                    <span className="text-amber-200/60">
                      · {targetMeta.flag} {targetMeta.native}
                    </span>
                  )}
                </p>
              )}

              {expandedWord && (
                <WordDefinition
                  entry={wordEntry}
                  loading={wordLoading}
                  fallback={wordFallback}
                />
              )}
              <ContextAccordion context={active.context} />
            </div>
            <SpeakButton
              text={active.originalText}
              language={language}
              className="mt-1 shrink-0"
            />
          </motion.div>
        ) : (
          <motion.div
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="mt-3 flex min-h-20 flex-col items-center justify-center gap-2 text-center"
          >
            <Languages className="size-5 text-ink-3" />
            <p className="text-sm text-ink-3">
              {empty
                ? t("shadow.noSubtitles")
                : paused
                  ? t("shadow.pausedBetweenLines")
                  : t("shadow.playToFollow")}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {timeline.issues.length > 0 && (
        <p className="mt-3 border-t border-white/5 pt-2 font-mono text-[0.625rem] text-ink-3">
          {timeline.issues.filter((i) => i.kind === "gap").length > 0
            ? "Des silences séparent certaines répliques — aucune phrase n'est affichée pendant ces trous."
            : "Horodatages ajustés pour éviter les chevauchements."}
        </p>
      )}
    </section>
  );
}

/* ── Utilitaire : mots connus via la requête publique ────────────────── */

async function fetchKnown(words: string[]): Promise<Set<string>> {
  try {
    const base = convexHttpUrl();
    if (!base) return new Set();
    const res = await fetch(`${base}/api/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: "slang:knownWords",
        args: { words },
        format: "json",
      }),
    });
    if (!res.ok) return new Set();
    const data = (await res.json()) as { status?: string; value?: unknown };
    if (data.status !== "success" || !Array.isArray(data.value)) return new Set();
    return new Set(data.value.filter((v): v is string => typeof v === "string"));
  } catch {
    return new Set();
  }
}

function convexHttpUrl(): string {
  const ws = (import.meta.env.VITE_CONVEX_URL as string | undefined) ?? "";
  return ws.startsWith("ws") ? `https${ws.slice(3)}` : "";
}
