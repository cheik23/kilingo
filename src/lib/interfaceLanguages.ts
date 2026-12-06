/* ═══════════════════════════════════════════════════════════════════════
   LANGUE DE L'INTERFACE — registre pur (aucun React, aucun DOM au chargement)

   Pourquoi ce module séparé : le backend Convex doit VALIDER la langue
   d'interface enregistrée dans le profil, et le frontend doit proposer la
   même liste. Importer `i18n.tsx` (React + dictionnaires) depuis une
   mutation Convex serait impossible ; ce fichier est donc la seule source
   de vérité des codes, noms natifs, drapeaux, direction et couverture.

   DISTINCTION FONDAMENTALE
   · `interfaceLanguage` — la langue de l'application (ce module).
   · langues d'apprentissage — `learning.myLanguages` côté Convex. Ce module
     ne les lit ni ne les écrit JAMAIS : changer l'interface ne doit pas
     changer ce que l'utilisateur apprend.

   COUVERTURE HONNÊTE
   Le français est la seule langue dont on peut affirmer aujourd'hui que
   l'interface est complète. Les dictionnaires en/es/zh/ar/ru sont très
   fournis, mais des écrans historiques (Atlas, profil, réglages) gardent
   des libellés français codés en dur : ils sont donc PARTIELS, comme de,
   pt, ja et les six langues africaines. L'UI doit l'afficher, pas le
   cacher. Passer une langue en « full » exige un recensement des chaînes
   réellement rendues, pas la taille du dictionnaire.
   ═══════════════════════════════════════════════════════════════════════ */

export type InterfaceLanguageCoverage = "full" | "partial";

export type InterfaceLanguageMeta = {
  code: string;
  /** Nom dans la langue elle-même — jamais traduit. */
  native: string;
  flag: string;
  dir: "ltr" | "rtl";
  coverage: InterfaceLanguageCoverage;
};

/**
 * Métadonnées des 15 langues d'interface réellement sélectionnables.
 * `coverage: "full"` = aucun libellé français connu sur les écrans rendus ;
 * `coverage: "partial"` = dictionnaire fourni mais repli français assumé.
 * Seul `fr` est déclaré complet à ce stade.
 */
export const INTERFACE_LANGUAGE_META: Record<string, InterfaceLanguageMeta> = {
  fr: { code: "fr", native: "Français", flag: "🇫🇷", dir: "ltr", coverage: "full" },
  en: { code: "en", native: "English", flag: "🇬🇧", dir: "ltr", coverage: "partial" },
  es: { code: "es", native: "Español", flag: "🇪🇸", dir: "ltr", coverage: "partial" },
  zh: { code: "zh", native: "中文", flag: "🇨🇳", dir: "ltr", coverage: "partial" },
  ar: { code: "ar", native: "العربية", flag: "🇸🇦", dir: "rtl", coverage: "partial" },
  ru: { code: "ru", native: "Русский", flag: "🇷🇺", dir: "ltr", coverage: "partial" },
  sw: { code: "sw", native: "Kiswahili", flag: "🇰🇪", dir: "ltr", coverage: "partial" },
  ln: { code: "ln", native: "Lingála", flag: "🇨🇩", dir: "ltr", coverage: "partial" },
  ha: { code: "ha", native: "Hausa", flag: "🇳🇬", dir: "ltr", coverage: "partial" },
  yo: { code: "yo", native: "Yorùbá", flag: "🇳🇬", dir: "ltr", coverage: "partial" },
  zu: { code: "zu", native: "isiZulu", flag: "🇿🇦", dir: "ltr", coverage: "partial" },
  wo: { code: "wo", native: "Wolof", flag: "🇸🇳", dir: "ltr", coverage: "partial" },
  de: { code: "de", native: "Deutsch", flag: "🇩🇪", dir: "ltr", coverage: "partial" },
  pt: { code: "pt", native: "Português", flag: "🇵🇹", dir: "ltr", coverage: "partial" },
  ja: { code: "ja", native: "日本語", flag: "🇯🇵", dir: "ltr", coverage: "partial" },
};

/**
 * Ordre d'affichage : les langues demandées par la mission d'abord
 * (fr, en, es, de, pt, ar, zh, ja), puis les autres langues réellement
 * prises en charge. Aucune langue non traduite n'apparaît ici.
 */
export const INTERFACE_LANGUAGE_ORDER: readonly string[] = [
  "fr",
  "en",
  "es",
  "de",
  "pt",
  "ar",
  "zh",
  "ja",
  "ru",
  "sw",
  "ln",
  "ha",
  "yo",
  "zu",
  "wo",
];

/** Tous les codes valides, dans l'ordre d'affichage. */
export const INTERFACE_LANGUAGE_CODES: readonly string[] =
  INTERFACE_LANGUAGE_ORDER;

/** Type guard : vrai uniquement pour un code réellement pris en charge. */
export function isInterfaceLanguage(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(INTERFACE_LANGUAGE_META, value) &&
    INTERFACE_LANGUAGE_ORDER.includes(value)
  );
}

/** Métadonnées d'un code, ou `null` s'il n'est pas pris en charge. */
export function interfaceLanguageMeta(
  code: unknown,
): InterfaceLanguageMeta | null {
  return isInterfaceLanguage(code) ? INTERFACE_LANGUAGE_META[code] : null;
}

/** Couverture réelle d'un code — `null` si le code est inconnu. */
export function interfaceLanguageCoverage(
  code: unknown,
): InterfaceLanguageCoverage | null {
  return interfaceLanguageMeta(code)?.coverage ?? null;
}

/* ── Persistance (localStorage) ──────────────────────────────────────
   Deux clés seulement :
   · `ui_lang`          — la langue active (déjà utilisée par i18n.tsx) ;
   · `kilingo.interfaceLang.chosen` — l'utilisateur a fait un choix
     EXPLICITE (première ouverture, sélecteur ou profil). Sans ce marqueur,
     la porte de premier lancement peut encore s'afficher.

   `persistInterfaceLanguageChoice` n'écrit RIEN d'autre : ni
   `shadow.targetLang` (langue de traduction des sous-titres), ni
   `def_lang` (langue des définitions), ni une quelconque clé
   d'apprentissage. C'est testé. */

export const INTERFACE_LANGUAGE_STORAGE_KEY = "ui_lang";
export const INTERFACE_LANGUAGE_CHOSEN_KEY = "kilingo.interfaceLang.chosen";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    // `typeof window` : en test Bun, `localStorage` peut exister sans que
    // l'on soit dans un vrai navigateur — on ne veut pas d'effet de bord.
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Langue enregistrée sur cet appareil, ou `null` (valeur inconnue incluse). */
export function readStoredInterfaceLanguage(
  storage: StorageLike | null = defaultStorage(),
): string | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(INTERFACE_LANGUAGE_STORAGE_KEY);
    return isInterfaceLanguage(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** L'utilisateur a-t-il déjà choisi explicitement une langue d'interface ? */
export function hasChosenInterfaceLanguage(
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(INTERFACE_LANGUAGE_CHOSEN_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Enregistre un choix explicite. Retourne `false` si le code est inconnu
 * ou si le stockage est indisponible (mode privé saturé) — l'appelant
 * garde alors l'état en mémoire pour la session.
 */
export function persistInterfaceLanguageChoice(
  code: unknown,
  storage: StorageLike | null = defaultStorage(),
): boolean {
  if (!isInterfaceLanguage(code) || !storage) return false;
  try {
    storage.setItem(INTERFACE_LANGUAGE_STORAGE_KEY, code);
    storage.setItem(INTERFACE_LANGUAGE_CHOSEN_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/* ── Détection du navigateur (première ouverture) ────────────────────
   On ne DEVINE pas une langue non prise en charge : un navigateur `nl-NL`
   retombe sur le français, pas sur une interface à moitié inventée. */

/** `pt-BR` → `pt`, `zh-Hans-CN` → `zh`, `de-AT` → `de`. */
export function languageFromTag(tag: string): string {
  const primary = tag.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return primary;
}

/**
 * Première langue du navigateur réellement prise en charge.
 * `candidates` est injecté pour rester testable sans `navigator`.
 */
export function detectBrowserInterfaceLanguage(
  candidates: readonly string[] | undefined,
): string | null {
  for (const tag of candidates ?? []) {
    const code = languageFromTag(tag);
    if (isInterfaceLanguage(code)) return code;
  }
  return null;
}

/** Détection réelle dans le navigateur — `null` hors navigateur. */
export function browserInterfaceLanguage(): string | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & { languages?: readonly string[] };
  const list =
    Array.isArray(nav.languages) && nav.languages.length > 0
      ? nav.languages
      : nav.language
        ? [nav.language]
        : [];
  return detectBrowserInterfaceLanguage(list);
}
