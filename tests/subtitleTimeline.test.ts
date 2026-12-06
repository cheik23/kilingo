import { describe, expect, test } from "bun:test";
import {
  auditTimeline,
  buildTimeline,
  GAP_TOLERANCE_S,
  hasTranslation,
  heldSegmentAt,
  nextSegment,
  previousSegment,
  segmentAt,
  segmentIndexAt,
  translationFor,
  translationState,
  type TimelineInput,
} from "../src/lib/subtitleTimeline";

/**
 * Timeline déterministe calée sur les instants exigés par la mission
 * (média de ~3 min 49 = 229 s) : 0:00, 0:59, 1:33, 2:09, 2:24, fin.
 * Les textes sont numérotés pour qu'aucune phrase ne puisse être confondue
 * avec une autre — c'est l'invariant « jamais la traduction d'une autre
 * phrase ».
 */
const SEGMENTS: TimelineInput[] = [
  { id: 0, start: 0, end: 4.2, originalText: "On commence au début", translatedText: "We start at the beginning" },
  { id: 1, start: 10, end: 14.5, originalText: "Dix secondes plus tard", translatedText: "Ten seconds later" },
  { id: 2, start: 59, end: 63.4, originalText: "Cinquante-neuf secondes", translatedText: "Fifty-nine seconds" },
  { id: 3, start: 93, end: 97.2, originalText: "Une minute trente-trois", translatedText: "One minute thirty-three" },
  { id: 4, start: 129, end: 133.8, originalText: "Deux minutes neuf", translatedText: "Two minutes nine" },
  { id: 5, start: 144, end: 148.1, originalText: "Deux minutes vingt-quatre", translatedText: "" },
  { id: 6, start: 225, end: 229, originalText: "La fin du média", translatedText: "The end of the media" },
];

const TIMELINE = buildTimeline(SEGMENTS);

describe("buildTimeline — qualité des horodatages", () => {
  test("conserve les 7 segments valides et une durée de 3:49", () => {
    expect(TIMELINE.segments).toHaveLength(7);
    expect(TIMELINE.duration).toBe(229);
    expect(TIMELINE.dropped).toBe(0);
    expect(TIMELINE.issues.filter((i) => i.kind === "overlap")).toHaveLength(0);
  });

  test("trie chronologiquement une entrée désordonnée", () => {
    const shuffled = [SEGMENTS[4], SEGMENTS[0], SEGMENTS[6], SEGMENTS[2], SEGMENTS[1], SEGMENTS[5], SEGMENTS[3]];
    const tl = buildTimeline(shuffled);
    expect(tl.segments.map((s) => s.id)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(tl.starts).toEqual([0, 10, 59, 93, 129, 144, 225]);
  });

  test("rejette une durée nulle ou négative sans l'inventer", () => {
    const tl = buildTimeline([
      { id: 1, start: 5, end: 5, originalText: "nul" },
      { id: 2, start: 8, end: 7, originalText: "négatif" },
      { id: 3, start: -2, end: 3, originalText: "négatif start" },
      { id: 4, start: 10, end: 12, originalText: "valide" },
    ]);
    expect(tl.segments.map((s) => s.id)).toEqual([4]);
    expect(tl.dropped).toBe(3);
    expect(tl.issues.some((i) => i.kind === "invalid_duration")).toBe(true);
    expect(tl.issues.some((i) => i.kind === "invalid_start")).toBe(true);
    expect(tl.duration).toBe(12);
  });

  test("rogne un chevauchement anormal au début du segment suivant", () => {
    const tl = buildTimeline([
      { id: 1, start: 0, end: 8, originalText: "trop longue" },
      { id: 2, start: 5, end: 9, originalText: "commence à 5" },
    ]);
    expect(tl.segments[0].effectiveEnd).toBe(5);
    expect(tl.segments[0].endAdjusted).toBe(true);
    expect(tl.segments[0].declaredEnd).toBe(8);
    expect(tl.issues.some((i) => i.kind === "overlap" && i.seconds === 3)).toBe(true);
    // À 6 s, seule la seconde phrase est active — pas la première.
    expect(segmentAt(tl, 6)?.id).toBe(2);
  });

  test("tolère un micro-chevauchement Whisper (< 120 ms)", () => {
    const tl = buildTimeline([
      { id: 1, start: 0, end: 2.05, originalText: "un" },
      { id: 2, start: 2, end: 4, originalText: "deux" },
    ]);
    expect(tl.segments[0].effectiveEnd).toBe(2.05);
    expect(tl.issues.some((i) => i.kind === "overlap")).toBe(false);
  });

  test("signale un trou supérieur à la tolérance, sans le combler", () => {
    const tl = buildTimeline([
      { id: 1, start: 0, end: 2, originalText: "un" },
      { id: 2, start: 5, end: 7, originalText: "deux" },
    ]);
    const gap = tl.issues.find((i) => i.kind === "gap");
    expect(gap).toBeDefined();
    expect(gap?.seconds).toBe(3);
    expect(tl.segments).toHaveLength(2);
  });

  test("ignore un cue sans texte (musique) et le compte", () => {
    const tl = buildTimeline([{ id: 1, start: 0, end: 2, originalText: "   " }]);
    expect(tl.segments).toHaveLength(0);
    expect(tl.dropped).toBe(1);
    expect(tl.issues[0].kind).toBe("empty_text");
  });
});

describe("segmentAt — synchronisation sur le temps réel", () => {
  test.each([
    [0, 0],
    [0.01, 0],
    [4.19, 0],
    [59, 2],
    [60.5, 2],
    [93, 3],
    [129, 4],
    [133.79, 4],
    [144, 5],
    [225, 6],
    [228.99, 6],
  ])("à %s s → segment %s", (time, id) => {
    expect(segmentAt(TIMELINE, time)?.id).toBe(id);
  });

  test("fin exclusive : le segment n'est plus actif à sa fin exacte", () => {
    expect(segmentAt(TIMELINE, 4.2)).toBeUndefined();
    expect(segmentAt(TIMELINE, 229)).toBeUndefined();
  });

  test("dans un trou → aucun segment (jamais l'ancienne phrase)", () => {
    expect(segmentAt(TIMELINE, 5)).toBeUndefined();
    expect(segmentAt(TIMELINE, 50)).toBeUndefined();
    expect(segmentAt(TIMELINE, 150)).toBeUndefined();
  });

  test("retour arrière et avance rapide recalculent immédiatement", () => {
    // 2:09 → retour à 0:59
    expect(segmentAt(TIMELINE, 129)?.id).toBe(4);
    expect(segmentAt(TIMELINE, 59)?.id).toBe(2);
    // avance à 2:24
    expect(segmentAt(TIMELINE, 144)?.id).toBe(5);
    // retour au début
    expect(segmentAt(TIMELINE, 0)?.id).toBe(0);
  });

  test("temps pathologique (NaN, négatif) → undefined", () => {
    expect(segmentAt(TIMELINE, Number.NaN)).toBeUndefined();
    expect(segmentAt(TIMELINE, -3)).toBeUndefined();
  });

  test("timeline vide → undefined", () => {
    expect(segmentAt(buildTimeline([]), 1)).toBeUndefined();
  });
});

describe("pause, segments voisins et maintien", () => {
  test("en pause dans un trou, heldSegmentAt garde la phrase entendue", () => {
    // Pause à 5 s (trou après le segment 0) : on garde le segment 0.
    expect(segmentAt(TIMELINE, 5)).toBeUndefined();
    expect(heldSegmentAt(TIMELINE, 5)?.id).toBe(0);
  });

  test("heldSegmentAt ne remplace pas le segment actif", () => {
    expect(heldSegmentAt(TIMELINE, 60)?.id).toBe(2);
  });

  test("segment suivant / précédent", () => {
    expect(nextSegment(TIMELINE, 60)?.id).toBe(3);
    expect(nextSegment(TIMELINE, 93)?.id).toBe(4);
    expect(previousSegment(TIMELINE, 93)?.id).toBe(2);
    expect(previousSegment(TIMELINE, 60)?.id).toBe(1);
    expect(previousSegment(TIMELINE, 0)).toBeUndefined();
    expect(nextSegment(TIMELINE, 229)).toBeUndefined();
  });

  test("segmentIndexAt suit segmentAt", () => {
    expect(segmentIndexAt(TIMELINE, 129)).toBe(4);
    expect(segmentIndexAt(TIMELINE, 5)).toBe(-1);
  });
});

describe("traduction — jamais celle d'une autre phrase", () => {
  test("traduction absente → missing (pas de copie de l'original)", () => {
    expect(translationState(SEGMENTS[5])).toBe("missing");
    expect(hasTranslation(SEGMENTS[5])).toBe(false);
  });

  test("traduction identique à l'original → missing", () => {
    expect(
      translationState({
        originalText: "Comment ça va",
        translatedText: "Comment ça va",
      }),
    ).toBe("missing");
  });

  test("statuts pending / failed respectés", () => {
    expect(
      translationState({ originalText: "a", translatedText: "", translationStatus: "pending" }),
    ).toBe("pending");
    expect(
      translationState({ originalText: "a", translatedText: "b", translationStatus: "failed" }),
    ).toBe("failed");
  });

  test("translationFor renvoie la traduction du segment demandé, ou null", () => {
    expect(translationFor(TIMELINE, 2)).toBe("Fifty-nine seconds");
    expect(translationFor(TIMELINE, 5)).toBeNull();
    expect(translationFor(TIMELINE, 999)).toBeNull();
  });

  test("aucune traduction n'est dupliquée d'un segment à l'autre", () => {
    const seen = new Map<string, number>();
    for (const seg of TIMELINE.segments) {
      if (!hasTranslation(seg)) continue;
      const tr = translationFor(TIMELINE, seg.id)!;
      const prev = seen.get(tr);
      expect(prev).toBeUndefined();
      seen.set(tr, seg.id);
    }
  });
});

describe("auditTimeline", () => {
  test("timeline saine", () => {
    const audit = auditTimeline(TIMELINE);
    expect(audit.healthy).toBe(true);
    expect(audit.total).toBe(7);
    expect(audit.dropped).toBe(0);
  });

  test("timeline réparée : non saine, mais exploitable", () => {
    const tl = buildTimeline([
      { id: 1, start: 0, end: 8, originalText: "un" },
      { id: 2, start: 5, end: 9, originalText: "deux" },
    ]);
    const audit = auditTimeline(tl);
    expect(audit.healthy).toBe(false);
    expect(audit.overlaps).toBe(1);
    expect(audit.adjusted).toBe(1);
    expect(audit.total).toBe(2);
  });

  test("les tolérances sont des constantes publiques stables", () => {
    expect(GAP_TOLERANCE_S).toBe(0.75);
  });
});
