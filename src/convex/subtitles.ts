import { v } from "convex/values";
import {
  compileExpression,
  normalizeForLexicalMatch,
  type CompiledExpression,
} from "../lib/lexicalMatch";

/**
 * One synchronized subtitle line. Whisper supplies the original text and the
 * `start`/`end` timestamps; the translation step supplies `translatedText`.
 * `words` est présent quand le moteur ASR a fourni de VRAIS timestamps de
 * mots (faster-whisper word_timestamps=True) — jamais fabriqués côté app.
 */
export const subtitleValidator = v.object({
  id: v.number(),
  start: v.number(), // seconds
  end: v.number(), // seconds
  originalText: v.string(),
  translatedText: v.string(),
  isSlang: v.boolean(),
  /** Langue réellement parlée (source du segment). */
  sourceLang: v.optional(v.string()),
  /** Langue vers laquelle ce segment a été traduit. */
  targetLang: v.optional(v.string()),
  /**
   * Disponibilité de la traduction, décidée à la FUSION (jamais devinée
   * par l'UI) : `available` seulement si un texte traduit non vide et
   * différent de l'original existe. `missing` = « Traduction
   * indisponible » ; `pending` = pipeline encore en cours.
   */
  translationStatus: v.optional(
    v.union(
      v.literal("available"),
      v.literal("missing"),
      v.literal("pending"),
      v.literal("failed"),
    ),
  ),
  words: v.optional(
    v.array(
      v.object({
        word: v.string(),
        start: v.number(),
        end: v.number(),
        probability: v.optional(v.number()),
      }),
    ),
  ),
});

/** Timestamp de mot RÉEL produit par le moteur ASR (karaoké mot par mot). */
export type WordTimestamp = {
  word: string;
  start: number;
  end: number;
  probability?: number;
};

export type Subtitle = {
  id: number;
  start: number;
  end: number;
  originalText: string;
  translatedText: string;
  isSlang: boolean;
  context?: string;
  /** Langue source du segment (celle qui est réellement prononcée). */
  sourceLang?: string;
  /** Langue cible de la traduction du segment. */
  targetLang?: string;
  /** État de disponibilité de LA traduction de CE segment. */
  translationStatus?: "available" | "missing" | "pending" | "failed";
  /** Mots horodatés par le moteur — absent si l'ASR ne les fournit pas. */
  words?: WordTimestamp[];
};

/** A slang expression detected inside the media. */
export const slangHitValidator = v.object({
  expression: v.string(),
  meaning: v.string(),
  context: v.optional(v.string()),
  subtitleIds: v.array(v.number()),
});

export type SlangHit = {
  expression: string;
  meaning: string;
  context?: string;
  subtitleIds: number[];
};

/** Array validators reused by schema and function returns. */
export const subtitleArrayValidator = v.array(subtitleValidator);
export const slangHitArrayValidator = v.array(slangHitValidator);

/**
 * Whisper `response_format: "verbose_json"` segment shape (subset we rely on).
 * `words`/`confidence` sont optionnels : portés tels quels quand le moteur
 * ASR les fournit (faster-whisper word timestamps), jamais fabriqués — le
 * contrat Shadow ne change pas.
 */
export type WhisperSegment = {
  id: number;
  start: number;
  end: number;
  text: string;
  /** Word timestamps du moteur (quand timestamp_granularities[]="word"). */
  words?: { start?: number; end?: number; word?: string }[];
  /** Confiance optionnelle (exp(avg_logprob) pour Whisper). */
  confidence?: number;
};

type FusionInput = {
  segments: WhisperSegment[];
  translations: string[]; // one per segment, same order
  slangPhrases: string[]; // formes de surface à signaler (normalisées par le matcher)
  /** Langue réellement parlée (source des segments). */
  sourceLang?: string;
  /** Langue cible de la traduction demandée. */
  targetLang?: string;
};

/**
 * Fuse Whisper timestamps with per-segment translations and flag lines that
 * contain slang. The subtitle ids are the Whisper segment ids so the two
 * arrays can always be re-aligned if needed.
 */
export function fuseSubtitles({
  segments,
  translations,
  slangPhrases,
  sourceLang,
  targetLang,
}: FusionInput): Subtitle[] {
  // Même matcher lexical que `detectSlangFromDatabase` : une expression
  // courte (« PE ») ne doit pas marquer une ligne à cause de « peut ».
  const matchers = slangPhrases
    .map((phrase) => compileExpression(phrase))
    .filter((m): m is CompiledExpression => m !== null);

  return segments.map((seg, i) => {
    // LOT D — une traduction ABSENTE reste vide. L'ancien repli
    // (`|| seg.text.trim()`) recopiait la source dans la colonne traduction :
    // l'utilisateur voyait « traduction = original » et croyait à un bug de
    // câblage. Vide = « pas encore traduit », un état que l'UI affiche
    // explicitement au lieu de dupliquer la ligne source.
    const translated = translations[i]?.trim() ?? "";
    const source = normalizeForLexicalMatch(seg.text);
    const target = normalizeForLexicalMatch(translated);
    const isSlang = matchers.some(
      (m) => m.test(source) || m.test(target),
    );
    // Word timestamps du moteur : filtrage strict (word/start/end valides,
    // end >= start) puis portage tel quel — jamais de timestamps inventés.
    const words: WordTimestamp[] | undefined = (seg.words ?? [])
      .filter(
        (w): w is { word: string; start: number; end: number } =>
          typeof w.word === "string" &&
          w.word.trim().length > 0 &&
          typeof w.start === "number" &&
          typeof w.end === "number" &&
          w.end >= w.start,
      )
      .map((w) => ({ word: w.word, start: w.start, end: w.end }));
    // Statut décidé ICI, sur la donnée réelle : une traduction identique à
    // l'original (ancien repli) ou vide est `missing`, jamais `available`.
    const sameAsSource =
      translated.length > 0 &&
      translated.toLowerCase().trim() === seg.text.trim().toLowerCase();
    const translationStatus: Subtitle["translationStatus"] = !translated || sameAsSource
      ? "missing"
      : "available";
    return {
      id: seg.id,
      start: seg.start,
      end: seg.end,
      originalText: seg.text.trim(),
      translatedText: translated,
      isSlang,
      ...(sourceLang ? { sourceLang } : {}),
      ...(targetLang ? { targetLang } : {}),
      translationStatus,
      ...(words.length > 0 ? { words } : {}),
    };
  });
}

/** Format seconds as an `m:ss` display string. */
export function formatTimestamp(seconds: number): string {
  // Clamp : un temps négatif/NaN (course de clock, seek pendant buffering)
  // ne doit jamais s'afficher « -1:-3 » — borne à 0.
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Sous-titre actif à l'instant t (karaoké). Fonction PURE partagée par
 * ShadowView (auto-scroll) et SubtitlePanel (surlignage) — remplace les deux
 * recherches inline dupliquées. undefined entre deux segments : comportement
 * attendu hors plage, pas un bug.
 */
export function activeSubtitle(
  subtitles: readonly Subtitle[],
  t: number,
): Subtitle | undefined {
  return subtitles.find((s) => t >= s.start && t < s.end);
}
