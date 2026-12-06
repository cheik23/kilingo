import { describe, expect, test } from "bun:test";

import {
  ensureDictionaryOverlays,
  frenchDictionaryEntries,
  SUPPORTED_UI_LANGS,
  translateFor,
} from "../src/lib/i18n";
import { COMPLETION } from "../src/lib/i18n.completion";
import { normalizePlaceholders } from "../src/lib/i18n.placeholders";
import { SCREEN_COPY, setScreenCopyLang, tx } from "../src/lib/i18n.screen";
import { SCREEN_EXTRA } from "../src/lib/i18n.screen.extra";
import { SCREEN_FIXES } from "../src/lib/i18n.screen.fixes";

function variables(text: string): string[] {
  return [...text.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
}

describe("interpolation des traductions", () => {
  test("chaque variable française est conservée dans les 15 langues", () => {
    ensureDictionaryOverlays();
    const french = frenchDictionaryEntries();
    const keys = Object.keys(french).filter((key) => variables(french[key]).length > 0);
    expect(keys.length).toBeGreaterThan(0);

    for (const lang of SUPPORTED_UI_LANGS) {
      if (lang === "fr") continue;
      for (const key of keys) {
        const expected = variables(french[key]);
        const template = translateFor(lang, key);
        // L'ordre peut changer avec la grammaire ; l'ensemble des variables
        // doit être exactement celui du français.
        expect(new Set(variables(template)), `${lang}.${key}`).toEqual(
          new Set(expected),
        );
        const values = Object.fromEntries(
          expected.map((name, index) => [name, `VAL${index}`]),
        );
        const rendered = translateFor(lang, key, values);
        expect(rendered, `${lang}.${key}`).not.toContain("{");
        for (const value of Object.values(values)) {
          expect(rendered, `${lang}.${key}`).toContain(value);
        }
      }
    }
  });

  test("les valeurs brutes de la complétion portent les variables françaises", () => {
    const french = frenchDictionaryEntries();
    for (const lang of SUPPORTED_UI_LANGS) {
      if (lang === "fr") continue;
      for (const [key, value] of Object.entries(COMPLETION[lang] ?? {})) {
        const expected = variables(french[key] ?? "");
        if (expected.length === 0) continue;
        expect(new Set(variables(value)), `${lang}.raw:${key}`).toEqual(
          new Set(expected),
        );
      }
    }
  });

  test("une langue qui réordonne les variables garde leur nom sémantique", () => {
    // Le japonais place {title} avant {x} ; renommer par position inverserait
    // « Badge » et « 5 ». Les noms restent donc ceux de la source.
    expect(translateFor("ja", "achievementReminders.almost")).toBe(
      "{title} に対して {x} を超える",
    );
    expect(
      translateFor("ja", "achievementReminders.almost", {
        x: 5,
        title: "Badge",
      }),
    ).toBe("Badge に対して 5 を超える");
  });

  test("un nom correct déjà présent est réservé avant de remplacer l'inconnu", () => {
    expect(normalizePlaceholders("{a} et {b}", "{x} puis {a}")).toBe(
      "{b} puis {a}",
    );
  });

  test("les valeurs brutes des libellés d'écran portent les variables françaises", () => {
    const french = {
      ...SCREEN_EXTRA.fr,
      ...SCREEN_COPY.fr,
      ...SCREEN_FIXES.fr,
    };
    for (const map of [SCREEN_COPY, SCREEN_EXTRA, SCREEN_FIXES]) {
      for (const lang of SUPPORTED_UI_LANGS) {
        if (lang === "fr") continue;
        for (const [key, value] of Object.entries(map[lang] ?? {})) {
          const expected = variables(french[key] ?? "");
          if (expected.length === 0) continue;
          expect(new Set(variables(value)), `${lang}.raw-screen:${key}`).toEqual(
            new Set(expected),
          );
        }
      }
    }
  });

  test("chaque variable des libellés d'écran est conservée", () => {
    const french = {
      ...SCREEN_EXTRA.fr,
      ...SCREEN_COPY.fr,
      ...SCREEN_FIXES.fr,
    };
    const keys = Object.keys(french).filter((key) => variables(french[key]).length > 0);
    expect(keys.length).toBeGreaterThan(0);
    for (const lang of SUPPORTED_UI_LANGS) {
      if (lang === "fr") continue;
      setScreenCopyLang(lang);
      for (const key of keys) {
        const template = tx(key);
        expect(new Set(variables(template)), `${lang}.tx:${key}`).toEqual(
          new Set(variables(french[key])),
        );
      }
    }
    setScreenCopyLang("fr");
  });
});
