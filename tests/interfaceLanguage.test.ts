import { describe, expect, test } from "bun:test";
import {
  INTERFACE_LANGUAGE_CHOSEN_KEY,
  INTERFACE_LANGUAGE_CODES,
  INTERFACE_LANGUAGE_META,
  INTERFACE_LANGUAGE_STORAGE_KEY,
  type StorageLike,
  detectBrowserInterfaceLanguage,
  hasChosenInterfaceLanguage,
  interfaceLanguageCoverage,
  isInterfaceLanguage,
  languageFromTag,
  persistInterfaceLanguageChoice,
  readStoredInterfaceLanguage,
} from "../src/lib/interfaceLanguages";
import {
  SUPPORTED_UI_LANGS,
  UI_LANGS,
  UI_LANG_META,
  UI_LANG_PARTIAL,
  translateFor,
  uiLangCoverage,
  uiLangMeta,
} from "../src/lib/i18n";

/** localStorage en mémoire — les tests ne touchent pas au vrai stockage. */
function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const storage: StorageLike & { dump: () => Record<string, string> } = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    dump: () => Object.fromEntries(map),
  };
  return storage;
}

describe("registre des langues d'interface", () => {
  test("les 8 langues demandées sont réellement prises en charge", () => {
    for (const code of ["fr", "en", "es", "de", "pt", "ar", "zh", "ja"]) {
      expect(isInterfaceLanguage(code)).toBe(true);
    }
  });

  test("15 langues sélectionnables, sans doublon ni code fantôme", () => {
    expect(INTERFACE_LANGUAGE_CODES).toHaveLength(15);
    expect(new Set(INTERFACE_LANGUAGE_CODES).size).toBe(15);
    expect(new Set(SUPPORTED_UI_LANGS)).toEqual(
      new Set(INTERFACE_LANGUAGE_CODES),
    );
    expect(UI_LANGS).toHaveLength(12);
    expect(UI_LANG_PARTIAL).toEqual(["de", "pt", "ja"]);
    expect([...UI_LANGS, ...UI_LANG_PARTIAL]).toHaveLength(15);
  });

  test("chaque langue a un nom natif, un drapeau et une direction", () => {
    for (const code of INTERFACE_LANGUAGE_CODES) {
      const meta = INTERFACE_LANGUAGE_META[code];
      expect(meta.native.length).toBeGreaterThan(1);
      expect(meta.flag.length).toBeGreaterThan(0);
      expect(["ltr", "rtl"]).toContain(meta.dir);
      expect(meta.code).toBe(code);
    }
  });

  test("la couverture est déclarée, jamais devinée", () => {
    // Seul le français n'a aucun libellé français codé en dur connu sur les
    // écrans rendus. Les dictionnaires en/es/zh/ar/ru sont fournis mais pas
    // exhaustifs : les déclarer « full » serait exactement la promesse que
    // la mission interdit.
    expect(interfaceLanguageCoverage("fr")).toBe("full");
    expect(uiLangCoverage("fr")).toBe("full");
    for (const code of ["en", "es", "zh", "ar", "ru", "de", "pt", "ja", "sw", "ln", "ha", "yo", "zu", "wo"]) {
      expect(interfaceLanguageCoverage(code)).toBe("partial");
      expect(uiLangCoverage(code)).toBe("partial");
    }
    // Un code inconnu n'a pas de couverture propre : `uiLangMeta` retombe
    // sur le français, et le code reste refusé par isInterfaceLanguage.
    expect(uiLangMeta("nl").native).toBe("Français");
  });

  test("de/pt/ja sont exposés avec leur nom natif et le drapeau attendu", () => {
    expect(uiLangMeta("de")).toMatchObject({
      native: "Deutsch",
      flag: "🇩🇪",
      coverage: "partial",
    });
    expect(uiLangMeta("pt").native).toBe("Português");
    expect(uiLangMeta("ja").native).toBe("日本語");
    expect(UI_LANG_META.ar.dir).toBe("rtl");
  });

  test("les codes inconnus sont refusés (casse et valeurs vides incluses)", () => {
    for (const bad of ["", "DE", "nl", "xx", "fr-FR", null, undefined, 42]) {
      expect(isInterfaceLanguage(bad)).toBe(false);
    }
    expect(interfaceLanguageCoverage("nl")).toBeNull();
  });
});

describe("dictionnaires réellement chargés", () => {
  test("de/pt/ja portent leur propre copie du noyau", () => {
    expect(translateFor("de", "common.uiLangTitle")).toBe("Oberflächensprache");
    expect(translateFor("de", "common.uiLangPrompt")).toContain("KILINGO");
    expect(translateFor("pt", "common.uiLangTitle")).toBe(
      "Idioma da interface",
    );
    expect(translateFor("ja", "common.uiLangTitle")).toBe("表示言語");
    expect(translateFor("ja", "nav.memory")).toBe("マイメモリー");
  });

  test("une clé absente du noyau partiel est couverte par la complétion", () => {
    // `review.fsrsNote` n'est pas dans le noyau ja : la complétion doit
    // fournir une traduction japonaise, jamais le français ni la clé brute.
    const translated = translateFor("ja", "review.fsrsNote");
    expect(translated).not.toBe(translateFor("fr", "review.fsrsNote"));
    expect(translated).toContain("FSRS");
    expect(translated).toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
    expect(translated.length).toBeGreaterThan(10);
  });

  test("les six langues complètes gardent leurs libellés historiques", () => {
    expect(translateFor("fr", "nav.memory")).toBe("Ma mémoire");
    expect(translateFor("en", "nav.memory")).toBe("My memory");
    expect(translateFor("es", "nav.memory")).toBe("Mi memoria");
    expect(translateFor("zh", "nav.memory")).toBe("我的记忆");
  });
});

describe("détection de la langue du navigateur", () => {
  test("normalise les tags régionaux", () => {
    expect(languageFromTag("pt-BR")).toBe("pt");
    expect(languageFromTag("de-AT")).toBe("de");
    expect(languageFromTag("zh-Hans-CN")).toBe("zh");
    expect(languageFromTag("ja_JP")).toBe("ja");
  });

  test("prend la première langue réellement prise en charge", () => {
    expect(detectBrowserInterfaceLanguage(["nl-NL", "de-DE"])).toBe("de");
    expect(detectBrowserInterfaceLanguage(["pt-BR"])).toBe("pt");
    expect(detectBrowserInterfaceLanguage(["en-US"])).toBe("en");
    expect(detectBrowserInterfaceLanguage(["nl-NL", "sv-SE"])).toBeNull();
    expect(detectBrowserInterfaceLanguage([])).toBeNull();
    expect(detectBrowserInterfaceLanguage(undefined)).toBeNull();
  });
});

describe("persistance du choix d'interface", () => {
  test("enregistre la langue + le marqueur de choix explicite", () => {
    const storage = memoryStorage();
    expect(hasChosenInterfaceLanguage(storage)).toBe(false);
    expect(persistInterfaceLanguageChoice("de", storage)).toBe(true);
    expect(storage.dump()[INTERFACE_LANGUAGE_STORAGE_KEY]).toBe("de");
    expect(storage.dump()[INTERFACE_LANGUAGE_CHOSEN_KEY]).toBe("1");
    expect(readStoredInterfaceLanguage(storage)).toBe("de");
    expect(hasChosenInterfaceLanguage(storage)).toBe(true);
  });

  test("refuse un code inconnu sans rien écrire", () => {
    const storage = memoryStorage();
    expect(persistInterfaceLanguageChoice("nl", storage)).toBe(false);
    expect(storage.dump()).toEqual({});
  });

  test("une valeur stockée inconnue est ignorée (pas de crash)", () => {
    const storage = memoryStorage({ [INTERFACE_LANGUAGE_STORAGE_KEY]: "xx" });
    expect(readStoredInterfaceLanguage(storage)).toBeNull();
  });

  test("ne touche NI la langue de traduction NI les langues d'apprentissage", () => {
    const initial = {
      "shadow.targetLang": "en",
      def_lang: "es",
      "kilingo.learningLanguages": JSON.stringify(["wo", "ja"]),
      "kilingo.focus": "wo",
    };
    const storage = memoryStorage(initial);
    expect(persistInterfaceLanguageChoice("pt", storage)).toBe(true);

    const after = storage.dump();
    // Deux clés ajoutées, exactement.
    expect(Object.keys(after).sort()).toEqual(
      [...Object.keys(initial), INTERFACE_LANGUAGE_STORAGE_KEY, INTERFACE_LANGUAGE_CHOSEN_KEY].sort(),
    );
    for (const [key, value] of Object.entries(initial)) {
      expect(after[key]).toBe(value);
    }
  });

  test("un stockage qui lève une exception ne fait pas planter l'application", () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("quota");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("quota");
      },
    };
    expect(readStoredInterfaceLanguage(throwing)).toBeNull();
    expect(hasChosenInterfaceLanguage(throwing)).toBe(false);
    expect(persistInterfaceLanguageChoice("fr", throwing)).toBe(false);
  });
});

/**
 * La refonte Shadow ajoute un vocabulaire propre (sections, transport,
 * sous-titres). Ces libellés vivent dans l'overlay `i18n.shadow.ts` : ils
 * doivent être résolus dans les 15 langues sélectionnables — jamais affichés
 * comme une clé brute — et retomber sur le français pour les six langues
 * africaines sans bloc dédié.
 */
describe("libellés Shadow dans toutes les langues d'interface", () => {
  const shadowKeys = [
    "shadow.placeTitle",
    "shadow.placeDescription",
    "shadow.translateTo",
    "shadow.modeLink",
    "shadow.modeFile",
    "shadow.modeText",
    "shadow.modeSubs",
    "shadow.uploadCta",
    "shadow.analyseText",
    "shadow.textImportedTitle",
    "shadow.statusDone",
    "shadow.statusFailed",
    "shadow.translationPending",
    "shadow.previousLine",
    "shadow.nextLine",
    "shadow.done",
    "shadow.newMedia",
  ] as const;

  test("chaque clé est traduite dans les 15 langues, sans clé brute", () => {
    for (const lang of INTERFACE_LANGUAGE_CODES) {
      for (const key of shadowKeys) {
        const value = translateFor(lang, key as never);
        expect(value).not.toBe(key);
        expect(value.trim().length).toBeGreaterThan(1);
        expect(value).not.toContain("{");
      }
    }
  });

  test("les neuf langues de l'overlay ont leur propre traduction", () => {
    expect(translateFor("en", "shadow.placeTitle")).toBe("Shadow a media");
    expect(translateFor("es", "shadow.translateTo")).toBe("Traducir a");
    expect(translateFor("de", "shadow.translateTo")).toBe("Übersetzen nach");
    expect(translateFor("pt", "shadow.analyseText")).toBe("Analise o texto");
    expect(translateFor("ar", "shadow.statusDone")).toBe("مكتمل");
    expect(translateFor("zh", "shadow.previousLine")).toBe("上一句");
    expect(translateFor("ja", "shadow.nextLine")).toBe("次の文");
    expect(translateFor("ru", "shadow.translationPending")).toContain("Перевод");
  });

  test("les langues africaines reçoivent aussi une traduction Shadow", () => {
    for (const lang of ["sw", "ln", "ha", "yo", "zu", "wo"] as const) {
      for (const key of ["shadow.placeTitle", "shadow.subtitles"] as const) {
        const value = translateFor(lang, key);
        expect(value).not.toBe(translateFor("fr", key));
        expect(value.trim().length).toBeGreaterThan(1);
      }
    }
  });
});
