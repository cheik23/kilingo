/* ═══════════════════════════════════════════════════════════════════════
   TIMELINE DE SOUS-TITRES — source unique de la synchronisation Shadow

   Pourquoi ce module existe : trois endroits cherchaient le segment actif
   à leur façon (`Array.find` dans SubtitlePanel, une seconde boucle dans
   ShadowView, une troisième dans MediaRoom). Aucun ne vérifiait que les
   données étaient ordonnées, duraient un temps positif ou ne se
   chevauchaient pas ; SubtitlePanel gardait même la dernière phrase
   affichée 3 s APRÈS sa fin — une phrase obsolète pendant un trou, et une
   traduction qui ne correspondait plus au son.

   Ici, tout est pur et déterministe :
     · `buildTimeline()` TRIE, REJETTE les segments invalides et répare les
       chevauchements anormaux — sans jamais inventer d'horodatage ;
     · `segmentAt()` répond en logarithme (recherche binaire) et ne renvoie
       RIEN dans un trou : pas de repli sur une ancienne phrase ;
     · `auditTimeline()` expose les anomalies (trous, chevauchements,
       durées nulles) pour que l'UI puisse le dire honnêtement ;
     · `translationState()` distingue traduit / manquant / en attente /
       échoué — une traduction absente n'est jamais remplacée par
       l'original, et l'UI affiche « Traduction indisponible ».

   Aucune horloge, aucun DOM : ce module est utilisé par le lecteur, les
   tests unitaires et le banc média Playwright.
   ═══════════════════════════════════════════════════════════════════════ */

/** Sous-titre minimal accepté par la timeline (compatible Subtitle). */
export type TimelineInput = {
  id: number;
  start: number;
  end: number;
  originalText: string;
  translatedText?: string;
  translationStatus?: TranslationStatus;
};

export type TranslationStatus = "available" | "missing" | "pending" | "failed";

export type TimelineSegment<T extends TimelineInput = TimelineInput> = T & {
  /** Indice dans la timeline triée (≠ id du moteur ASR). */
  index: number;
  /** Fin réellement utilisée après réparation d'un chevauchement. */
  effectiveEnd: number;
  /** Fin déclarée par le moteur avant réparation. */
  declaredEnd: number;
  /** true quand la fin a été rognée pour supprimer un chevauchement. */
  endAdjusted: boolean;
};

export type TimelineIssueKind =
  | "invalid_duration" // end <= start, NaN, négatif
  | "invalid_start" // start négatif / non fini
  | "overlap" // chevauchement > tolérance
  | "gap" // trou > tolérance
  | "empty_text"; // segment sans texte (ignoré)

export type TimelineIssue = {
  kind: TimelineIssueKind;
  /** id(s) concernés — jamais un index interne. */
  ids: number[];
  /** Secondes concernées (début du problème). */
  at: number;
  /** Durée du trou / du chevauchement, quand elle a un sens. */
  seconds?: number;
};

export type SubtitleTimeline<T extends TimelineInput = TimelineInput> = {
  segments: TimelineSegment<T>[];
  /** Débuts triés — mêmes indices que `segments`. */
  starts: number[];
  duration: number;
  issues: TimelineIssue[];
  /** Nombre de segments rejetés (invalides ou vides). */
  dropped: number;
};

/** Tolérance de chevauchement : Whisper produit des micro-recouvrements
 *  (< 120 ms) entre segments voisins, ce n'est pas une anomalie. Au-delà,
 *  la fin du segment précédent est rognée au début du suivant. */
export const OVERLAP_TOLERANCE_S = 0.12;

/** En dessous, un « trou » est le souffle entre deux répliques, pas un
 *  défaut : l'UI n'affiche l'avertissement qu'au-delà. */
export const GAP_TOLERANCE_S = 0.75;

/** Un segment doit durer au moins cela pour être exploitable. */
export const MIN_SEGMENT_S = 0.05;

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Construit une timeline sûre à partir de segments possiblement désordonnés,
 * invalides ou chevauchants.
 *
 * Règles (aucune invention d'horodatage) :
 *   · start/end non finis, start < 0, end <= start → segment REJETÉ ;
 *   · texte vide → REJETÉ (un cue musical n'a rien à afficher) ;
 *   · tri stable par start puis id ;
 *   · chevauchement > tolérance → la fin du PRÉCÉDENT est rognée au début
 *     du suivant (le suivant est la vérité du moteur) ; si le précédent
 *     devient trop court, il est rejeté ;
 *   · trous > tolérance → consignés, jamais comblés.
 */
export function buildTimeline<T extends TimelineInput>(
  input: readonly T[],
): SubtitleTimeline<T> {
  const issues: TimelineIssue[] = [];
  let dropped = 0;

  const valid: T[] = [];
  for (const raw of input) {
    if (!raw || !finite(raw.start) || raw.start < 0) {
      issues.push({ kind: "invalid_start", ids: [raw?.id ?? -1], at: 0 });
      dropped += 1;
      continue;
    }
    if (!finite(raw.end) || raw.end <= raw.start) {
      issues.push({
        kind: "invalid_duration",
        ids: [raw.id],
        at: raw.start,
      });
      dropped += 1;
      continue;
    }
    if (!raw.originalText || !raw.originalText.trim()) {
      issues.push({ kind: "empty_text", ids: [raw.id], at: raw.start });
      dropped += 1;
      continue;
    }
    valid.push(raw);
  }

  // Tri stable : à start égal, l'id du moteur départage (ordre déterministe).
  valid.sort((a, b) => a.start - b.start || a.id - b.id);

  const segments: TimelineSegment<T>[] = [];
  for (const raw of valid) {
    const prev = segments[segments.length - 1];
    let effectiveEnd = raw.end;
    const endAdjusted = false;

    if (prev && raw.start < prev.effectiveEnd) {
      const overlap = prev.effectiveEnd - raw.start;
      if (overlap > OVERLAP_TOLERANCE_S) {
        issues.push({
          kind: "overlap",
          ids: [prev.id, raw.id],
          at: raw.start,
          seconds: round3(overlap),
        });
        // Le segment qui commence est la référence : on rogne le précédent.
        const shortened = raw.start - prev.start;
        if (shortened >= MIN_SEGMENT_S) {
          prev.effectiveEnd = raw.start;
          prev.endAdjusted = true;
        } else {
          // Trop court pour rester lisible : on retire le précédent.
          segments.pop();
          dropped += 1;
        }
        effectiveEnd = raw.end;
      }
      // Chevauchement sous la tolérance : on garde la fin déclarée. Le
      // segment suivant gagne au `segmentAt` (début le plus récent).
    }

    segments.push({
      ...raw,
      index: segments.length,
      declaredEnd: raw.end,
      effectiveEnd,
      endAdjusted,
    });
  }

  // Les trous sont calculés APRÈS réparation, sur les fins effectives.
  for (let i = 1; i < segments.length; i += 1) {
    const prev = segments[i - 1];
    const cur = segments[i];
    const gap = cur.start - prev.effectiveEnd;
    if (gap > GAP_TOLERANCE_S) {
      issues.push({
        kind: "gap",
        ids: [prev.id, cur.id],
        at: prev.effectiveEnd,
        seconds: round3(gap),
      });
    }
  }

  const last = segments[segments.length - 1];
  return {
    segments,
    starts: segments.map((s) => s.start),
    duration: last ? last.effectiveEnd : 0,
    issues,
    dropped,
  };
}

/**
 * Segment actif à l'instant `t` — recherche binaire, aucun repli.
 *
 * `t` négatif ou non fini → undefined. Dans un trou → undefined : l'appelant
 * décide d'afficher un état neutre, jamais la phrase précédente. Un segment
 * dont la fin a été rognée n'est plus actif après sa fin effective.
 */
export function segmentAt<T extends TimelineInput>(
  timeline: SubtitleTimeline<T>,
  t: number,
): TimelineSegment<T> | undefined {
  if (!finite(t) || t < 0) return undefined;
  const { segments } = timeline;
  if (segments.length === 0) return undefined;

  // Dernier segment dont le début est <= t.
  let lo = 0;
  let hi = segments.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].start <= t) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (found < 0) return undefined;
  const seg = segments[found];
  return t < seg.effectiveEnd ? seg : undefined;
}

/** Index du segment actif (ou -1). */
export function segmentIndexAt<T extends TimelineInput>(
  timeline: SubtitleTimeline<T>,
  t: number,
): number {
  return segmentAt(timeline, t)?.index ?? -1;
}

/**
 * Segment à afficher quand la lecture est EN PAUSE : le segment actif, ou le
 * dernier segment dont le début précède `t` s'il n'y en a pas (pause dans un
 * trou ou sur la fin exacte). Ce n'est PAS un repli de lecture : l'appelant
 * ne s'en sert que si `paused === true`, pour que l'utilisateur garde sous
 * les yeux la phrase qu'il vient d'entendre.
 */
export function heldSegmentAt<T extends TimelineInput>(
  timeline: SubtitleTimeline<T>,
  t: number,
): TimelineSegment<T> | undefined {
  const active = segmentAt(timeline, t);
  if (active) return active;
  if (!finite(t) || t < 0) return undefined;
  const { segments } = timeline;
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    if (segments[i].start <= t) return segments[i];
  }
  return undefined;
}

/** Segment suivant strictement après `t` (pour le bouton « suivant »). */
export function nextSegment<T extends TimelineInput>(
  timeline: SubtitleTimeline<T>,
  t: number,
): TimelineSegment<T> | undefined {
  if (!finite(t)) return undefined;
  const i = segmentIndexAt(timeline, t);
  if (i >= 0) return timeline.segments[i + 1];
  return timeline.segments.find((s) => s.start > t);
}

/** Segment précédent : celui qui commence avant `t` (retour arrière). */
export function previousSegment<T extends TimelineInput>(
  timeline: SubtitleTimeline<T>,
  t: number,
): TimelineSegment<T> | undefined {
  if (!finite(t)) return undefined;
  const active = segmentIndexAt(timeline, t);
  if (active > 0) return timeline.segments[active - 1];
  if (active === 0) return undefined;
  // Dans un trou : le dernier segment commencé avant t.
  for (let i = timeline.segments.length - 1; i >= 0; i -= 1) {
    if (timeline.segments[i].start < t - 0.05) return timeline.segments[i];
  }
  return undefined;
}

/**
 * État de traduction d'un segment.
 *
 * `available` seulement si le texte traduit existe, n'est pas vide et n'est
 * pas une copie de l'original. Une traduction identique à la source est
 * traitée comme ABSENTE : c'est le symptôme exact de l'ancien backend qui
 * recopiait `originalText` dans `translatedText`, et l'UI ne doit pas faire
 * croire à une traduction.
 */
export function translationState(
  segment: Pick<TimelineInput, "originalText" | "translatedText" | "translationStatus">,
): TranslationStatus {
  if (segment.translationStatus === "pending") return "pending";
  if (segment.translationStatus === "failed") return "failed";
  const tr = (segment.translatedText ?? "").trim();
  if (!tr) return "missing";
  if (normalizeForCompare(tr) === normalizeForCompare(segment.originalText)) {
    return "missing";
  }
  return "available";
}

/** Vrai si le segment a une traduction affichable. */
export function hasTranslation(
  segment: Pick<TimelineInput, "originalText" | "translatedText" | "translationStatus">,
): boolean {
  return translationState(segment) === "available";
}

/** Résumé lisible du contrôle qualité (pour l'UI et les tests). */
export type TimelineAudit = {
  total: number;
  dropped: number;
  gaps: number;
  overlaps: number;
  adjusted: number;
  /** Premier problème rencontré, s'il y en a. */
  firstIssue?: TimelineIssue;
  /** true si la timeline est exploitable pour un karaoké fiable. */
  healthy: boolean;
};

export function auditTimeline<T extends TimelineInput>(
  timeline: SubtitleTimeline<T>,
): TimelineAudit {
  const gaps = timeline.issues.filter((i) => i.kind === "gap").length;
  const overlaps = timeline.issues.filter((i) => i.kind === "overlap").length;
  const adjusted = timeline.segments.filter((s) => s.endAdjusted).length;
  return {
    total: timeline.segments.length,
    dropped: timeline.dropped,
    gaps,
    overlaps,
    adjusted,
    firstIssue: timeline.issues[0],
    healthy:
      timeline.segments.length > 0 &&
      timeline.dropped === 0 &&
      overlaps === 0 &&
      adjusted === 0,
  };
}

/** « m:ss » — même format que `formatTimestamp` de convex/subtitles.ts. */
export function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Traduction attendue : le texte du segment dont l'id est `id`, jamais celui
 * d'un autre. Utilitaire de test/QA — il rend explicite l'invariant
 * « on n'affiche pas la traduction d'une autre phrase ».
 */
export function translationFor<T extends TimelineInput>(
  timeline: SubtitleTimeline<T>,
  id: number,
): string | null {
  const seg = timeline.segments.find((s) => s.id === id);
  if (!seg) return null;
  return translationState(seg) === "available"
    ? (seg.translatedText ?? "").trim()
    : null;
}

function normalizeForCompare(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
