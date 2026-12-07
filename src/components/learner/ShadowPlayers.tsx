import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Gauge,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { attachMediaClock } from "@/lib/mediaClock";
import { useI18n } from "@/lib/i18n";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════
   Lecteurs Shadow — fichier uploadé (audio/vidéo) + texte collé.

   Le « Shadow muet » venait de l'absence totale de lecteur pour les
   fichiers uploadés : le pipeline publiait mediaUrl mais rien ne le
   consommait. Ici, un élément <video>/<audio> natif avec une barre de
   transport complète.

   REFONTE MOBILE (A) :
     · la barre de progression occupe sa propre ligne — lisible au pouce ;
     · play/pause et ±5 s restent au centre, gros et accessibles ;
     · le volume, la vitesse et le plein écran tiennent sur une ligne
       secondaire, sans déborder à 320 px ;
     · l'horloge vient de `attachMediaClock` : `currentTime` réel, mis à
       jour à la fréquence écran, avec réaction immédiate à seeking,
       seeked, ratechange, pause, reprise et buffering.

   Le lecteur texte offre la même synchronisation sur une horloge
   virtuelle (1 segment = sa durée réelle), pour que « cliquer un segment
   déplace la position » fonctionne aussi sur du texte.
   ═══════════════════════════════════════════════════════════════════ */

export type ShadowControls = {
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  nudge: (delta: number) => void;
  prevSegment: (starts: number[]) => void;
  nextSegment: (starts: number[]) => void;
  setRate: (rate: number) => void;
  element: () => HTMLMediaElement | null;
};

/**
 * Un play() interrompu (AbortError — course preload/interruption) n'est PAS
 * une erreur de fichier ; NotAllowedError (autoplay policy) non plus.
 * Toute autre erreur est fatale.
 */
function playSafely(el: HTMLMediaElement, onFatal: () => void): void {
  el.play().catch((err: unknown) => {
    const e = err as { name?: string; message?: string } | null;
    if (e?.name === "AbortError" || e?.name === "NotAllowedError") {
      console.warn("[shadow] lecture différée :", e?.name);
      return;
    }
    console.error("[shadow] lecture impossible :", e?.name, e?.message);
    onFatal();
  });
}

export function fmtClock(s: number): string {
  const total = Math.max(0, Math.floor(s));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/* ── Barre de transport partagée ───────────────────────────────────── */

export function ShadowTransport({
  playing,
  time,
  duration,
  volume,
  muted,
  rate,
  hasMedia,
  onToggle,
  onSeek,
  onNudge,
  onPrevSeg,
  onNextSeg,
  onVolume,
  onMute,
  onRate,
  starts,
  minimal = false,
  volumeControl = true,
  rateControl = true,
  onFullscreen,
  isFullscreen = false,
  buffering = false,
}: {
  playing: boolean;
  time: number;
  duration: number;
  volume: number;
  muted: boolean;
  rate: number;
  hasMedia: boolean;
  onToggle: () => void;
  onSeek: (t: number) => void;
  onNudge: (d: number) => void;
  onPrevSeg: (starts: number[]) => void;
  onNextSeg: (starts: number[]) => void;
  onVolume: (v: number) => void;
  onMute: () => void;
  onRate: (r: number) => void;
  /** Timestamps de début des segments — pour sauts précis. */
  starts: number[];
  /** Mode texte : pas de son ni de vitesse — on masque ces contrôles. */
  minimal?: boolean;
  volumeControl?: boolean;
  rateControl?: boolean;
  /** Plein écran (fichier vidéo uniquement). */
  onFullscreen?: () => void;
  isFullscreen?: boolean;
  /** Mise en mémoire tampon — le bouton play affiche un spinner. */
  buffering?: boolean;
}) {
  const { t } = useI18n();
  const [ratesOpen, setRatesOpen] = useState(false);
  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  const seekFromClientX = (clientX: number, target: HTMLElement) => {
    if (!hasMedia || duration <= 0) return;
    const rect = target.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-noir-2 p-2.5">
      {/* Ligne 1 — progression pleine largeur, lisible au pouce. */}
      <div className="flex items-center gap-2">
        <span className="w-9 shrink-0 text-end font-mono text-[0.625rem] text-ink-2">
          {fmtClock(time)}
        </span>
        <div
          role="slider"
          aria-label={t("shadow.transportPosition")}
          aria-valuemin={0}
          aria-valuemax={Math.max(1, Math.round(duration))}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${fmtClock(time)} / ${fmtClock(duration)}`}
          tabIndex={0}
          onClick={(e) => seekFromClientX(e.clientX, e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              onNudge(-5);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              onNudge(5);
            } else if (e.key === "Home") {
              e.preventDefault();
              onSeek(0);
            } else if (e.key === "End") {
              e.preventDefault();
              onSeek(duration);
            }
          }}
          className="group relative h-6 min-w-0 flex-1 cursor-pointer touch-none"
        >
          <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10" />
          <span
            className="absolute top-1/2 start-0 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-gold-strong to-gold-soft"
            style={{ width: `${pct}%` }}
          />
          <span
            aria-hidden
            className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full bg-gold shadow-[0_0_0_3px_rgba(0,0,0,0.35)]"
            style={{ left: `calc(${pct}% - 7px)` }}
          />
        </div>
        <span className="w-9 shrink-0 font-mono text-[0.625rem] text-ink-3">
          {fmtClock(duration)}
        </span>
      </div>

      {/* Ligne 2 — gestes principaux, centrés, taille pouce. */}
      <div className="mt-1 flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onPrevSeg(starts)}
          disabled={!hasMedia}
          aria-label={t("shadow.previousSegment")}
          className="flex size-9 items-center justify-center rounded-full text-ink-2 transition-colors hover:text-gold disabled:opacity-30"
        >
          <SkipBack className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => onNudge(-5)}
          disabled={!hasMedia}
          aria-label={t("shadow.back5")}
          className="flex h-9 min-w-9 items-center justify-center rounded-full px-1.5 font-mono text-[0.6875rem] text-ink-2 transition-colors hover:text-gold disabled:opacity-30"
        >
          −5s
        </button>
        <button
          type="button"
          onClick={onToggle}
          disabled={!hasMedia}
          aria-label={playing ? t(tx("shadow.pause")) : t("shadow.play")}
          className="flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-gold to-gold-soft text-noir transition-transform active:scale-95 disabled:opacity-40"
        >
          {buffering ? (
            <Loader2 className="size-5 animate-spin" />
          ) : playing ? (
            <Pause className="size-5" />
          ) : (
            <Play className="size-5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onNudge(5)}
          disabled={!hasMedia}
          aria-label={t("shadow.forward5")}
          className="flex h-9 min-w-9 items-center justify-center rounded-full px-1.5 font-mono text-[0.6875rem] text-ink-2 transition-colors hover:text-gold disabled:opacity-30"
        >
          +5s
        </button>
        <button
          type="button"
          onClick={() => onNextSeg(starts)}
          disabled={!hasMedia}
          aria-label={t("shadow.nextSegment")}
          className="flex size-9 items-center justify-center rounded-full text-ink-2 transition-colors hover:text-gold disabled:opacity-30"
        >
          <SkipForward className="size-4" />
        </button>
      </div>

      {/* Ligne 3 — réglages secondaires (jamais hors écran à 320 px). */}
      {!minimal && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-white/5 pt-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNudge(-10)}
              disabled={!hasMedia}
              aria-label={t("shadow.back10")}
              className="rounded-md px-1.5 py-1 font-mono text-[0.5625rem] text-ink-3 transition-colors hover:text-gold disabled:opacity-30"
            >
              −10s
            </button>
            <button
              type="button"
              onClick={() => onNudge(10)}
              disabled={!hasMedia}
              aria-label={t("shadow.forward10")}
              className="rounded-md px-1.5 py-1 font-mono text-[0.5625rem] text-ink-3 transition-colors hover:text-gold disabled:opacity-30"
            >
              +10s
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {volumeControl && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onMute}
                  disabled={!hasMedia}
                  aria-label={muted ? t("shadow.unmute") : t(tx("shadow.volume"))}
                  className="flex size-8 items-center justify-center rounded-full text-ink-2 transition-colors hover:text-gold disabled:opacity-30"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="size-4" />
                  ) : (
                    <Volume2 className="size-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolume(Number(e.target.value))}
                  disabled={!hasMedia}
                  aria-label={t(tx("shadow.volume"))}
                  // Le volume reste accessible au pouce dès 320 px ; seul le
                  // libellé de vitesse se resserre, jamais le contrôle.
                  className="block w-12 accent-gold disabled:opacity-40 min-[380px]:w-14"
                />
              </div>
            )}

            {rateControl && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setRatesOpen((o) => !o)}
                  disabled={!hasMedia}
                  aria-label={t("shadow.speed")}
                  className="flex items-center gap-1 rounded-lg border border-white/10 px-1.5 py-1 font-mono text-[0.5625rem] text-ink-2 transition-colors hover:border-gold/40 hover:text-gold disabled:opacity-30"
                >
                  <Gauge className="size-3" /> {rate}×
                </button>
                {ratesOpen && (
                  <div className="absolute bottom-9 end-0 z-20 w-16 overflow-hidden rounded-xl border border-white/10 bg-noir shadow-xl">
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          onRate(r);
                          setRatesOpen(false);
                        }}
                        className={cn(
                          "block w-full px-3 py-1.5 text-start text-xs",
                          rate === r
                            ? "text-gold"
                            : "text-ink-2 hover:bg-white/5 hover:text-ink",
                        )}
                      >
                        {r}×
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {onFullscreen && (
              <button
                type="button"
                onClick={onFullscreen}
                disabled={!hasMedia}
                aria-label={
                  isFullscreen ? t("shadow.exitFullscreen") : t("shadow.fullscreen")
                }
                className="flex size-8 items-center justify-center rounded-full text-ink-2 transition-colors hover:text-gold disabled:opacity-30"
              >
                {isFullscreen ? (
                  <Minimize2 className="size-4" />
                ) : (
                  <Maximize2 className="size-4" />
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Lecteur de fichier uploadé (audio OU vidéo) ───────────────────── */

export function UploadedPlayer({
  mediaUrl,
  mediaType,
  onTime,
  onPlayingChange,
  onEnded,
  onError,
  controlsRef,
  starts,
}: {
  mediaUrl: string;
  mediaType: string;
  onTime: (t: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onEnded: () => void;
  onError: () => void;
  controlsRef: React.RefObject<ShadowControls | null>;
  starts: number[];
}) {
  const { t } = useI18n();
  const isVideo = mediaType === "video";
  const elRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRateState] = useState(1);
  const [failed, setFailed] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [aspect, setAspect] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Reprise en cas d'erreur réseau passagère : un seul retry auto.
  const retriedRef = useRef(false);

  // Callbacks stables : un parent qui recrée sa fonction ne doit pas
  // détacher/rebrancher l'horloge à chaque rendu.
  const onTimeRef = useRef(onTime);
  const onPlayingRef = useRef(onPlayingChange);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  // Refs « dernière valeur » : l'écriture appartient à la phase de commit,
  // pas au rendu (les lire/écrire pendant le rendu casse la compilation
  // React Compiler et peut exposer une valeur à moitié appliquée).
  useEffect(() => {
    onTimeRef.current = onTime;
    onPlayingRef.current = onPlayingChange;
    onEndedRef.current = onEnded;
    onErrorRef.current = onError;
  });

  // Nouveau média = nouvel essai.
  useEffect(() => {
    setFailed(false);
    retriedRef.current = false;
    setPlaying(false);
    setTime(0);
    setDuration(0);
    setBuffering(false);
    setAspect(null);
  }, [mediaUrl]);

  const getEl = () => elRef.current;

  useEffect(() => {
    const el = getEl();
    if (!el) return;
    el.volume = volume;
    el.muted = muted;
    el.playbackRate = rate;
  }, [volume, muted, rate, mediaUrl]);

  /* ── Horloge : currentTime réel, événements + rAF ── */
  useEffect(() => {
    const el = getEl();
    if (!el) return;
    const detach = attachMediaClock(el, (state) => {
      setTime(state.time);
      onTimeRef.current(state.time);
      setPlaying(!state.paused && !state.ended);
      setBuffering(state.buffering);
      if (state.duration > 0) setDuration(state.duration);
      if (state.errorCode !== null) {
        setFailed(true);
        onPlayingRef.current(false);
        onErrorRef.current();
      }
    });
    return detach;
  }, [mediaUrl]);

  /* ── Plein écran (API standard + repli iOS vidéo) ── */
  useEffect(() => {
    const onChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    const container = containerRef.current;
    const el = getEl();
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (container?.requestFullscreen) {
      void container.requestFullscreen().catch(() => {
        // Repli iOS : le <video> natif passe en plein écran.
        const v = el as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
        v?.webkitEnterFullscreen?.();
      });
      return;
    }
    const v = el as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    v?.webkitEnterFullscreen?.();
  };

  useEffect(() => {
    controlsRef.current = {
      play: () => {
        const el = getEl();
        if (el) playSafely(el, () => setFailed(true));
      },
      pause: () => getEl()?.pause(),
      toggle: () => {
        const el = getEl();
        if (!el) return;
        if (el.paused) playSafely(el, () => setFailed(true));
        else el.pause();
      },
      seek: (t) => {
        const el = getEl();
        if (!el) return;
        el.currentTime = Math.max(0, Math.min(el.duration || Infinity, t));
        // Émission immédiate même si la valeur n'a pas changé : l'UI se
        // recale sur le temps demandé sans attendre `seeked`.
        setTime(el.currentTime);
        onTimeRef.current(el.currentTime);
      },
      nudge: (d) => {
        const el = getEl();
        if (!el) return;
        el.currentTime = Math.max(0, Math.min(el.duration || Infinity, el.currentTime + d));
        setTime(el.currentTime);
        onTimeRef.current(el.currentTime);
      },
      prevSegment: (starts) => {
        const el = getEl();
        if (!el) return;
        const prev = [...starts].reverse().find((s) => s < el.currentTime - 0.4);
        if (prev !== undefined) {
          el.currentTime = prev;
          setTime(prev);
          onTimeRef.current(prev);
        }
      },
      nextSegment: (starts) => {
        const el = getEl();
        if (!el) return;
        const next = starts.find((s) => s > el.currentTime + 0.2);
        if (next !== undefined) {
          el.currentTime = next;
          setTime(next);
          onTimeRef.current(next);
        }
      },
      setRate: (r) => setRateState(r),
      element: getEl,
    };
    return () => {
      controlsRef.current = null;
    };
  }, [controlsRef, mediaUrl]);

  const MediaEl = isVideo ? "video" : "audio";
  return (
    <div
      ref={containerRef}
      className={cn(
        "overflow-hidden rounded-2xl border border-white/10 bg-black",
        isFullscreen && "flex h-full flex-col justify-center",
      )}
      data-testid="shadow-uploaded-player"
    >
      <div
        className={cn(
          "relative bg-black",
          isVideo ? "w-full" : "flex aspect-[21/6] items-center justify-center bg-noir",
        )}
        style={
          isVideo
            ? {
                aspectRatio: aspect ?? 16 / 9,
                // Garde les sous-titres visibles sous la vidéo sur mobile.
                maxHeight: isFullscreen ? "100dvh" : "56dvh",
              }
            : undefined
        }
      >
        <MediaEl
          ref={elRef as never}
          src={mediaUrl}
          preload="metadata"
          className={cn(isVideo && "size-full object-contain")}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget as HTMLVideoElement;
            if (vid.videoWidth > 0 && vid.videoHeight > 0) {
              setAspect(vid.videoWidth / vid.videoHeight);
            }
            const d = e.currentTarget.duration;
            if (Number.isFinite(d)) setDuration(d);
          }}
          onPlay={() => {
            setPlaying(true);
            onPlayingRef.current(true);
          }}
          onPause={() => {
            setPlaying(false);
            onPlayingRef.current(false);
          }}
          onEnded={() => {
            setPlaying(false);
            onPlayingRef.current(false);
            onEndedRef.current();
          }}
          onError={() => {
            if (!retriedRef.current) {
              retriedRef.current = true;
              const el = getEl();
              if (el) {
                el.load();
                return;
              }
            }
            setFailed(true);
            onPlayingRef.current(false);
            onErrorRef.current();
          }}
          onClick={isVideo ? () => controlsRef.current?.toggle() : undefined}
          controls={false}
          playsInline={isVideo ? true : undefined}
        />
        {!isVideo && (
          <div className="pointer-events-none flex flex-col items-center gap-2">
            <div
              className={cn(
                "flex size-16 items-center justify-center rounded-full border border-gold/30 bg-gold/10",
                playing && "ln-speak-ring",
              )}
            >
              <Volume2 className="size-7 text-gold" />
            </div>
            <p className="font-mono text-[0.625rem] uppercase tracking-widest text-ink-3">
              {playing ? tx("lecture en cours") : tx("audio prêt")}
            </p>
          </div>
        )}
        {buffering && !failed && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25"
            role="status"
            aria-live="polite"
          >
            <span className="flex items-center gap-2 rounded-full bg-noir/85 px-3 py-1.5 text-xs text-ink-2">
              <Loader2 className="size-3.5 animate-spin text-gold" />
              {t("shadow.buffering")}
            </span>
          </div>
        )}
        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-noir/85 p-4 text-center">
            <p className="max-w-xs text-sm text-ink-2">{t("shadow.mediaError")}</p>
            <button
              type="button"
              onClick={() => {
                retriedRef.current = false;
                setFailed(false);
                const el = getEl();
                if (el) {
                  el.load();
                  playSafely(el, () => setFailed(true));
                }
              }}
              className="rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-medium text-gold transition-colors hover:bg-gold/10"
            >
              {" "}{tx("Réessayer")}{" "}</button>
          </div>
        )}
      </div>
      <ShadowTransport
        playing={playing}
        time={time}
        duration={duration}
        volume={volume}
        muted={muted}
        rate={rate}
        hasMedia={!failed}
        starts={starts}
        buffering={buffering}
        onToggle={() => controlsRef.current?.toggle()}
        onSeek={(t) => controlsRef.current?.seek(t)}
        onNudge={(d) => controlsRef.current?.nudge(d)}
        onPrevSeg={(starts) => controlsRef.current?.prevSegment(starts)}
        onNextSeg={(starts) => controlsRef.current?.nextSegment(starts)}
        onVolume={(v) => {
          setVolume(v);
          setMuted(false);
        }}
        onMute={() => setMuted((m) => !m)}
        onRate={(r) => setRateState(r)}
        onFullscreen={isVideo ? toggleFullscreen : undefined}
        isFullscreen={isFullscreen}
      />
    </div>
  );
}

/* ── Lecteur texte (horloge virtuelle) ─────────────────────────────── */

export function TextShadowPlayer({
  title,
  segments,
  currentTime,
  onSeekClock,
  starts,
  onPlayingChange,
}: {
  title: string;
  segments: Array<{ id: number; start: number; end: number; text: string }>;
  currentTime: number;
  onSeekClock: (t: number) => void;
  starts: number[];
  onPlayingChange?: (playing: boolean) => void;
}) {
  const { t } = useI18n();
  const duration = useMemo(
    () => (segments.length > 0 ? segments[segments.length - 1].end : 0),
    [segments],
  );
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clockRef = useRef(currentTime);
  const durationRef = useRef(duration);
  useEffect(() => {
    clockRef.current = currentTime;
    durationRef.current = duration;
  }, [currentTime, duration]);

  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);

  useEffect(() => {
    if (!playing) {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      return;
    }
    timerRef.current = setInterval(() => {
      const next = clockRef.current + 0.25;
      const end = durationRef.current;
      if (next >= end) {
        setPlaying(false);
        onSeekClock(end);
        return;
      }
      onSeekClock(next);
    }, 250);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const active = segments.find(
    (s) => currentTime >= s.start && currentTime < s.end,
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-noir-2">
      <div className="border-b border-white/5 px-4 py-3">
        <p className="font-mono text-[0.625rem] uppercase tracking-widest text-gold">
          {t("shadow.textImportedTitle")}
        </p>
        {title ? (
          <h3 className="mt-0.5 font-display text-base font-semibold">{title}</h3>
        ) : null}
        {active && (
          <p className="mt-1 line-clamp-2 text-sm text-ink-2">{active.text}</p>
        )}
      </div>
      <ShadowTransport
        playing={playing}
        time={currentTime}
        duration={duration}
        volume={1}
        muted={false}
        rate={1}
        hasMedia={segments.length > 0}
        starts={starts}
        minimal
        onToggle={() => setPlaying((p) => !p)}
        onSeek={(t) => onSeekClock(Math.max(0, Math.min(duration, t)))}
        onNudge={(d) =>
          onSeekClock(Math.max(0, Math.min(duration, currentTime + d)))
        }
        onPrevSeg={(starts) => {
          const prev = [...starts].reverse().find((s) => s < currentTime - 0.4);
          onSeekClock(prev ?? 0);
        }}
        onNextSeg={(starts) => {
          const next = starts.find((s) => s > currentTime + 0.2);
          onSeekClock(next ?? duration);
        }}
        onVolume={() => {}}
        onMute={() => {}}
        onRate={() => {}}
      />
      <div className="flex items-center justify-between px-4 py-1.5 text-[0.6875rem] text-ink-3">
        <span className="flex items-center gap-1.5">
          <ChevronLeft className="size-3" /> segment
        </span>
        <span className="font-mono">
          {segments.findIndex((s) => s.id === active?.id) + 1} / {segments.length}
        </span>
        <span className="flex items-center gap-1.5">
          segment <ChevronRight className="size-3" />
        </span>
      </div>
    </div>
  );
}
