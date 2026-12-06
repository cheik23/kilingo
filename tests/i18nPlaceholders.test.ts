import { describe, expect, test } from "bun:test";

import {
  ensureDictionaryOverlays,
  frenchDictionaryEntries,
  SUPPORTED_UI_LANGS,
  translateFor,
} from "../src/lib/i18n";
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
        expect(variables(template), `${lang}.${key}`).toEqual(expected);
        const rendered = translateFor(
          lang,
          key,
          Object.fromEntries(expected.map((name) => [name, "X"])),
        );
        expect(rendered, `${lang}.${key}`).not.toContain("{");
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
        expect(variables(template), `${lang}.tx:${key}`).toEqual(
          variables(french[key]),
        );
      }
    }
    setScreenCopyLang("fr");
  });
});
