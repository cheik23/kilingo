/* ═══════════════════════════════════════════════════════════════════════
   HORLOGE DE LECTURE — branchée sur le TEMPS RÉEL du média

   La synchronisation Shadow ne doit jamais venir d'un minuteur indépendant :
   elle lit `currentTime` de l'élément média. Ce module branche une seule
   boucle `requestAnimationFrame` sur un `<video>`/`<audio>` et réagit à
   TOUS les événements qui déplacent l'horloge :

     play · playing · pause · timeupdate · seeking · seeked · ratechange ·
     ended · waiting · canplay · loadedmetadata · durationchange · error

   Conséquences attendues :
     · pendant la lecture, l'horloge est rafraîchie à la fréquence écran
       (le surlignage suit le son, pas des sauts de 250 ms) ;
     · un seek (barre, bouton ±5 s, clic sur une phrase) émet IMMÉDIATEMENT
       le nouveau temps, même en pause — le sous-titre est recalculé avant
       le prochain `timeupdate` ;
     · un changement de vitesse (`ratechange`) réémet le temps courant ;
     · un buffering (`waiting`) est signalé sans faire avancer l'horloge ;
     · pause et fin CONSERVENT le dernier temps : le segment actif reste
       affiché, il ne disparaît pas.

   Aucune dépendance React : testable dans un vrai navigateur (banc média
   Playwright) comme dans un test unitaire avec un faux élément.
   ═══════════════════════════════════════════════════════════════════════ */

export type PlaybackClockState = {
  /** `currentTime` réel du média, en secondes. */
  time: number;
  /** Durée réelle, 0 tant que les métadonnées ne sont pas chargées. */
  duration: number;
  paused: boolean;
  ended: boolean;
  /** true entre `waiting` et `playing` (ou `canplay`). */
  buffering: boolean;
  rate: number;
  /** Dernière erreur média observée (`MediaError.code`), sinon null. */
  errorCode: number | null;
};

export type MediaClockListener = (state: PlaybackClockState) => void;

const MEDIA_EVENTS = [
  "loadedmetadata",
  "durationchange",
  "timeupdate",
  "play",
  "playing",
  "pause",
  "seeking",
  "seeked",
  "ratechange",
  "ended",
  "waiting",
  "stalled",
  "canplay",
  "error",
  "emptied",
] as const;

function readState(el: HTMLMediaElement, buffering: boolean): PlaybackClockState {
  const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
  const time = Number.isFinite(el.currentTime) ? Math.max(0, el.currentTime) : 0;
  return {
    time: duration > 0 ? Math.min(time, duration) : time,
    duration,
    paused: el.paused,
    ended: el.ended,
    buffering,
    rate: Number.isFinite(el.playbackRate) && el.playbackRate > 0 ? el.playbackRate : 1,
    errorCode: el.error?.code ?? null,
  };
}

/**
 * Branche l'horloge sur `el`. Retourne la fonction de détachement (à appeler
 * dans le cleanup React). Émet un état immédiatement, puis à chaque
 * événement et à chaque frame tant que le média avance.
 */
export function attachMediaClock(
  el: HTMLMediaElement,
  onTick: MediaClockListener,
): () => void {
  let rafId: number | null = null;
  let disposed = false;
  let buffering = false;

  const emit = () => {
    if (disposed) return;
    onTick(readState(el, buffering));
  };

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const loop = () => {
    if (disposed) return;
    rafId = null;
    emit();
    // La boucle ne tourne QUE si le média avance réellement : en pause,
    // `currentTime` ne bouge pas et un rAF permanent brûlerait la batterie.
    if (!el.paused && !el.ended && el.readyState >= 2) {
      rafId = requestAnimationFrame(loop);
    }
  };

  const startLoop = () => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(loop);
  };

  const handleEvent = (event: Event) => {
    switch (event.type) {
      case "waiting":
      case "stalled":
        buffering = true;
        break;
      case "playing":
      case "canplay":
        buffering = false;
        break;
      case "pause":
      case "ended":
      case "error":
        buffering = false;
        stopLoop();
        break;
      case "emptied":
        buffering = false;
        stopLoop();
        break;
      default:
        break;
    }
    // Toujours émettre : c'est ce qui recalcule immédiatement le sous-titre
    // sur `seeking`/`seeked`, même quand la lecture est en pause.
    emit();
    if (event.type === "play" || event.type === "playing") startLoop();
    if (event.type === "timeupdate" && !el.paused) startLoop();
  };

  for (const name of MEDIA_EVENTS) {
    el.addEventListener(name, handleEvent);
  }

  // État initial : un média déjà chargé (cache, reprise) doit s'afficher
  // sans attendre le premier événement.
  emit();
  if (!el.paused && !el.ended) startLoop();

  return () => {
    disposed = true;
    stopLoop();
    for (const name of MEDIA_EVENTS) {
      el.removeEventListener(name, handleEvent);
    }
  };
}

/**
 * Force une réévaluation après une action programmatique (seek, changement
 * de source). Les navigateurs émettent `seeking`/`seeked`, mais certains
 * n'émettent rien quand la valeur demandée est identique : l'appelant peut
 * alors lire lui-même l'état via `readMediaClock`.
 */
export function readMediaClock(
  el: HTMLMediaElement,
  buffering = false,
): PlaybackClockState {
  return readState(el, buffering);
}
