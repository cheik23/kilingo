/**
 * Traductions ajoutées pour la clôture : les toasts/statuts du pipeline
 * Shadow et les raisons de correction d'Atlas ne doivent plus rester
 * français quand l'interface est dans une des neuf langues de l'overlay.
 *
 * Ces tests figent la présence des clés ET des variables d'interpolation :
 * une traduction qui perd `{n}` ou `{name}` produirait un texte tronqué.
 */
import { describe, expect, test } from "bun:test";

import { CORRECTION_REASONS } from "../src/lib/atlasLinguistics";
import { AUTH_LANGS, getAuthCopy } from "../src/lib/i18n.auth";
import {
  getAtlasReasonCopy,
  translateAtlasReason,
  type AtlasReasonKey,
} from "../src/lib/i18n.atlas";
import { getShadowCopy } from "../src/lib/i18n.shadow";

const LANGS = ["fr", "en", "es", "de", "pt", "ja", "zh", "ar", "ru"] as const;

const REASON_KEYS: AtlasReasonKey[] = [
  "thirdPerson",
  "accentsPunctuation",
  "saToCa",
  "punctuation",
  "saToCaPunctuation",
  "accentPunctuation",
  "accent",
  "apostrophe",
  "apostropheHyphen",
  "casing",
  "apostrophePunctuation",
  "sms",
  "questionReformulated",
  "searchFormRemoved",
];

describe("Atlas — raisons de correction traduites", () => {
  test("les neuf langues couvrent les quatorze raisons", () => {
    for (const lang of LANGS) {
      const copy = getAtlasReasonCopy(lang);
      for (const key of REASON_KEYS) {
        expect(copy[key], `${lang}.${key}`).toBeTruthy();
        expect(copy[key].trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  test("toutes les raisons du moteur sont couvertes par le mapping", () => {
    // Lien direct avec atlasLinguistics : une nouvelle raison non mappée
    // échoue ici au lieu de retomber silencieusement en français.
    expect(CORRECTION_REASONS.length).toBeGreaterThanOrEqual(14);
    for (const lang of LANGS) {
      for (const reason of CORRECTION_REASONS) {
        const translated = translateAtlasReason(reason, lang);
        expect(translated.trim().length, `${lang} · ${reason}`).toBeGreaterThan(0);
        if (lang !== "fr") {
          expect(translated, `${lang} · ${reason}`).not.toBe(reason);
        }
      }
    }
  });

  test("une raison connue est traduite, une inconnue reste intacte", () => {
    expect(
      translateAtlasReason("Accents et ponctuation rétablis.", "en"),
    ).toBe("Accents and punctuation restored.");
    expect(translateAtlasReason("Raison maison.", "en")).toBe("Raison maison.");
    // Langue sans bloc de raisons (swahili) : repli français explicite.
    expect(
      translateAtlasReason("Accents et ponctuation rétablis.", "sw"),
    ).toBe("Accents et ponctuation rétablis.");
    // Toutes les raisons réellement produites par le moteur sont mappées.
    expect(
      translateAtlasReason(
        "« ça va » est à la 3e personne : « ça vas » n'existe pas.",
        "en",
      ),
    ).toBe("“ça va” is third person: “ça vas” does not exist.");
  });
});

describe("Connexion — copie de la page", () => {
  test("les quinze langues couvrent tous les libellés, sans valeur vide", () => {
    expect(AUTH_LANGS).toEqual([
      "fr",
      "en",
      "es",
      "de",
      "pt",
      "ja",
      "zh",
      "ar",
      "ru",
      "sw",
      "ln",
      "ha",
      "yo",
      "zu",
      "wo",
    ]);
    for (const lang of AUTH_LANGS) {
      const copy = getAuthCopy(lang);
      for (const [key, value] of Object.entries(copy)) {
        expect(value.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  test("l'anglais ne réutilise pas les libellés français", () => {
    const en = getAuthCopy("en");
    const fr = getAuthCopy("fr");
    expect(en.title).toBe("Step into the movement");
    expect(en.sendCode).toBe("Send my code");
    expect(en.title).not.toBe(fr.title);
    // Le swahili a désormais son propre bloc, plus de repli français.
    expect(getAuthCopy("sw")).not.toEqual(fr);
    expect(getAuthCopy("sw").title).toBe("Ingia kwenye harakati");
  });
});

describe("Shadow — libellés du pipeline", () => {
  test("les neuf langues traduisent statuts, toasts et erreurs", () => {
    const keys = [
      "importFailed",
      "analyzeFailed",
      "retranslateFailed",
      "pipelineFailedTitle",
      "completeTitle",
      "mediaSent",
      "textSaved",
      "failureCard",
      "targetSameSource",
      "uploadTooLarge",
      "notMediaFile",
      "localFailureNote",
      "sourceVideoSubs",
      "stepPending",
    ] as const;
    for (const lang of LANGS) {
      const copy = getShadowCopy(lang);
      expect(copy, lang).toBeDefined();
      for (const key of keys) {
        expect(copy!.shadow[key].trim().length, `${lang}.${key}`).toBeGreaterThan(
          0,
        );
      }
    }
  });

  test("les variables d'interpolation sont conservées", () => {
    for (const lang of LANGS) {
      const copy = getShadowCopy(lang)!.shadow;
      expect(copy.importLinesSynced, lang).toContain("{n}");
      expect(copy.importLinesUnsynced, lang).toContain("{n}");
      expect(copy.failureCard, lang).toContain("{error}");
      expect(copy.uploadTooLarge, lang).toContain("{mb}");
      expect(copy.audioTooLong, lang).toContain("{min}");
      expect(copy.audioTooLong, lang).toContain("{limit}");
      expect(copy.notMediaFile, lang).toContain("{name}");
    }
  });

  test("l'anglais ne réutilise pas les libellés français du pipeline", () => {
    const en = getShadowCopy("en")!.shadow;
    expect(en.pipelineFailedTitle).toBe("Processing failed");
    expect(en.importFailed).toBe("Import failed");
    expect(en.targetSameSource).not.toContain("Choisis");
    expect(en.localFailureNote).not.toContain("Aucun envoi");
  });
});
