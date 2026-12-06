/* ═══════════════════════════════════════════════════════════════════════
   ATLAS — COUCHE LINGUISTIQUE DÉTERMINISTE (P0.3.15)

   Pourquoi ce module existe : Atlas envoyait TOUTE requête latine à Urban
   Dictionary en la déclarant anglaise (`guessLang` retournait « en »). La
   requête française « Comment ça vas » a donc récupéré la définition
   communautaire réelle de Urban Dictionary — un « screwdriver » (jus
   d'orange + vodka) — et l'a affichée comme le sens du français. Aucun
   contrôle de plausibilité n'existait entre la requête et la définition.

   Ce module ne devine RIEN et n'appelle AUCUN service :
     · détection de langue par écriture + marqueurs lexicaux ;
     · correction orthographique par table FERMÉE (typos attestées) ;
     · fiche de référence éditoriale pour les expressions courantes ;
     · rejet explicite d'une définition dont la langue ou le sujet ne
       correspondent pas à la requête ;
     · état « inconnu » assumé : mieux vaut ne rien dire que d'inventer.

   Aucune étymologie, origine ou référence culturelle n'est écrite sans
   être établie. Les champs `origin` absents restent absents.
   ═══════════════════════════════════════════════════════════════════════ */

export type AtlasLang =
  | "fr"
  | "en"
  | "es"
  | "pt"
  | "de"
  | "it"
  | "zh"
  | "ar"
  | "ru"
  | "ja"
  | "ko"
  | "unknown";

export type AtlasRegister =
  | "courant"
  | "familier"
  | "argot"
  | "vulgaire"
  | "formel"
  | "soutenu"
  | "internet";

/** Texte localisé fr/en — jamais une troisième langue inventée. */
export type AtlasLocalized = { fr: string; en: string };

export type AtlasExample = {
  text: string;
  /** Traduction SEULEMENT vers l'autre langue (pas de doublon). */
  translation?: Partial<Record<"fr" | "en", string>>;
};

export type AtlasReferenceEntry = {
  /** Forme affichée, correctement accentuée. */
  expression: string;
  /** Clé normalisée (sans accents, ponctuation ni casse). */
  key: string;
  aliases?: string[];
  language: AtlasLang;
  /** Variété réellement documentée (US, UK, français courant…). */
  variety?: string;
  /** Traduction naturelle vers fr et/ou en. */
  translation: Partial<Record<"fr" | "en", string>>;
  /** Sens littéral uniquement quand il éclaire l'expression. */
  literal?: AtlasLocalized;
  /** Sens réel, expliqué dans les deux langues. */
  meaning: AtlasLocalized;
  /** Explication contextuelle (usage, situation). */
  contextual?: AtlasLocalized;
  register: AtlasRegister;
  /** Région uniquement quand elle est établie. */
  region?: string;
  /** Origine uniquement quand elle est établie (sinon : omise). */
  origin?: AtlasLocalized;
  examples: AtlasExample[];
  /** Variantes dans la langue de la fiche (formes proches). */
  variants?: string[];
  /** Variantes de TRADUCTION, proposées dans la langue cible. */
  variantsByTarget?: Partial<Record<"fr" | "en", string[]>>;
  warning?: AtlasLocalized;
  offensive?: boolean;
  contextDependent?: boolean;
  /** true = fait éditorial vérifié ; false = usage communautaire. */
  verified: boolean;
};

export type LanguageDetection = {
  lang: AtlasLang;
  confidence: number;
  reasons: string[];
};

export type QueryCorrection = {
  corrected: string;
  changed: boolean;
  reason?: string;
  /** Langue détectée APRÈS correction (la correction peut révéler un accent). */
  detection: LanguageDetection;
};

export type AtlasBaseRow = {
  expression: string;
  meaning: string;
  literal?: string;
  context?: string;
  example?: string;
  register?: string;
  region?: string;
  language?: string;
  meaningLang?: string;
};

export type AtlasDictionaryEntry = {
  expression: string;
  meaning: string;
  example?: string;
  context?: string;
  register?: string;
  region?: string;
  _src?: "local" | "ud" | "wiki" | string;
};

export type AtlasCandidate = {
  expression: string;
  meaning: string;
  meaningLang: string;
  literal?: string;
  example?: string;
  /** Phrase de contexte brute de la base (compatibilité d'affichage). */
  context?: string;
  contextual?: string;
  naturalTranslation?: string;
  naturalTranslationLang?: string;
  register?: string;
  region?: string;
  language?: string;
  variants?: string[];
  warning?: string;
  origin?: string;
  source: "reference" | "base" | "dictionary";
  /** Définition communautaire : jamais présentée comme vérifiée. */
  community: boolean;
  verified: boolean;
  offensive?: boolean;
  contextDependent?: boolean;
  examples?: AtlasExample[];
};

export type AtlasAnalysis = {
  raw: string;
  corrected: string;
  correction: QueryCorrection;
  detection: LanguageDetection;
  status: "reference" | "base" | "dictionary" | "unknown";
  entry?: AtlasCandidate;
  reference?: AtlasReferenceEntry;
  /** Sources examinées puis écartées, avec la raison exacte. */
  rejected: { source: string; expression?: string; reason: string }[];
  /** Vrai si l'expression a plusieurs sens selon le contexte. */
  contextDependent: boolean;
  notes: string[];
};

/* ── Normalisation ─────────────────────────────────────────────────── */

const APOSTROPHES = /[’‘‛′`´]/g;

/** Minuscule, sans diacritiques latins, ponctuation → espace. */
export function normalizeExpression(input: string): string {
  return input
    .replace(APOSTROPHES, "'")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u00df-\u024f\u0400-\u04ff\u0600-\u06ff\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function words(input: string): string[] {
  const n = normalizeExpression(input);
  return n ? n.split(" ") : [];
}

export function atlasWordCount(input: string): number {
  return words(input).length;
}

/* Mots-outils : ils ne prouvent JAMAIS qu'une définition parle du sujet. */
const STOPWORDS = new Set<string>([
  // fr
  "le", "la", "les", "un", "une", "des", "du", "de", "d", "au", "aux", "et",
  "ou", "a", "à", "en", "dans", "sur", "pour", "par", "avec", "sans", "que",
  "qui", "quoi", "dont", "ou", "est", "sont", "ete", "etre", "avoir", "ai",
  "as", "avons", "avez", "ont", "je", "tu", "il", "elle", "on", "nous",
  "vous", "ils", "elles", "me", "te", "se", "ce", "cet", "cette", "ces",
  "mon", "ton", "son", "ma", "ta", "sa", "mes", "tes", "ses", "notre",
  "votre", "leur", "leurs", "ne", "pas", "plus", "moins", "tres", "si",
  "comme", "mais", "donc", "car", "ni", "y", "comment", "quand", "pourquoi",
  // en
  "the", "an", "and", "or", "of", "to", "in", "on", "at", "for", "with",
  "without", "from", "by", "is", "are", "was", "were", "be", "been", "being",
  "am", "do", "does", "did", "have", "has", "had", "i", "you", "he", "she",
  "it", "we", "they", "me", "him", "her", "us", "them", "my", "your", "his",
  "its", "our", "their", "this", "that", "these", "those", "a", "not", "no",
  "so", "but", "if", "then", "than", "as", "about", "into", "over", "just",
  // es / pt / de / it (les plus fréquents)
  "el", "los", "las", "una", "unos", "unas", "y", "o", "del", "al", "es",
  "son", "como", "que", "por", "para", "con", "muy", "se", "su", "sus",
  "um", "uma", "uns", "umas", "e", "do", "da", "dos", "das", "no", "na",
  "em", "por", "para", "com", "muito", "seu", "sua",
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem",
  "einer", "und", "oder", "ist", "sind", "war", "waren", "ich", "du", "er",
  "sie", "es", "wir", "ihr", "nicht", "mit", "für", "auf", "von", "zu",
  "il", "lo", "gli", "una", "uno", "e", "o", "di", "del", "della", "che",
  "chi", "cui", "non", "per", "con", "su", "come", "sono", "sei", "è",
]);

function contentTokens(input: string): string[] {
  return words(input).filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/* ── Détection de langue ───────────────────────────────────────────── */

const FR_MARKERS = new Set([
  "comment", "ca", "va", "vas", "bonjour", "salut", "merci", "oui", "non",
  "tres", "bien", "quoi", "qui", "avec", "pour", "dans", "mais", "je", "tu",
  "nous", "vous", "ils", "elles", "cest", "jai", "quand", "pourquoi", "alors",
  "aussi", "tout", "tous", "faire", "dire", "voir", "savoir", "peux", "peut",
  "veux", "veut", "suis", "es", "sommes", "etes", "sont", "mon", "ton", "son",
  "nickel", "bouffer", "kiffer", "ouais", "truc", "mec", "meuf", "grave",
  "chelou", "relou", "ouf", "carrement", "franchement", "putain", "merde",
  "daccord", "accord", "marche", "roule", "impec", "parfait", "super",
  /* Questions et vie quotidienne : sans ces marqueurs, une phrase comme
     « quelle heure est-il » tombait sur l'italien à cause du seul « il ». */
  "quelle", "quel", "quels", "quelles", "heure", "heures", "est", "il",
  "elle", "aujourd", "hui", "demain", "hier", "matin", "soir", "nuit",
  "temps", "jour", "semaine", "annee", "argent", "maison", "travail",
  "boulot", "ecole", "ami", "amie", "famille", "enfant", "homme", "femme",
  "ville", "pays", "monde", "vie", "amour", "bonsoir", "bonne", "excuse",
  "pardon", "svp", "stp", "combien", "ou", "daccord",
]);

const EN_MARKERS = new Set([
  "the", "and", "you", "your", "what", "whats", "how", "hows", "this", "that",
  "these", "those", "is", "are", "was", "were", "have", "has", "had", "do",
  "does", "did", "not", "dont", "cant", "wont", "aint", "gonna", "wanna",
  "finna", "lowkey", "highkey", "cap", "bet", "flex", "drip", "opp", "slaps",
  "sick", "wicked", "innit", "wagwan", "gutted", "chuffed", "knackered",
  "bants", "mate", "bloody", "piss", "taking", "mean", "meaning", "please",
  "thanks", "hello", "hi", "hey", "good", "bad", "very", "just", "about",
  "with", "from", "they", "them", "their", "there", "here", "when", "why",
]);

const ES_MARKERS = new Set([
  "el", "la", "los", "las", "que", "como", "estas", "esta", "estoy", "muy",
  "pero", "por", "para", "con", "hola", "gracias", "buenos", "buenas", "dias",
  "noche", "amigo", "tio", "vale", "guay", "chido", "padre", "madre", "no",
  "si", "yo", "tu", "nosotros", "vosotros", "ellos", "ser", "estar", "tener",
  "hacer", "decir", "porque", "cuando", "donde", "quien", "tambien",
]);

const PT_MARKERS = new Set([
  "nao", "voce", "voces", "como", "esta", "estou", "muito", "obrigado",
  "obrigada", "mas", "para", "por", "com", "ola", "bom", "boa", "dia",
  "noite", "amigo", "cara", "legal", "mano", "beleza", "tudo", "bem", "eu",
  "tu", "ele", "ela", "nos", "eles", "elas", "ser", "estar", "ter", "fazer",
  "dizer", "porque", "quando", "onde", "quem", "tambem",
]);

const DE_MARKERS = new Set([
  "der", "die", "das", "ich", "du", "er", "sie", "es", "wir", "ihr", "nicht",
  "wie", "geht", "und", "ist", "sind", "mit", "fur", "auf", "von", "zu",
  "ein", "eine", "einen", "einem", "einer", "haben", "hat", "bin", "bist",
  "sind", "war", "waren", "bitte", "danke", "hallo", "tschuss", "sehr",
  "aber", "oder", "auch", "noch", "schon", "doch", "mal", "was", "wer",
  "wo", "wann", "warum", "weil",
]);

const IT_MARKERS = new Set([
  "il", "lo", "la", "gli", "le", "un", "uno", "una", "che", "chi", "cui",
  "non", "per", "con", "su", "come", "sono", "sei", "siamo", "siete", "molto",
  "grazie", "ciao", "buongiorno", "buonasera", "amico", "ragazzo", "cosa",
  "perche", "quando", "dove", "anche", "ma", "o", "di", "del", "della",
  "questo", "questa", "quello", "quella", "bene", "male", "figo", "boh",
]);

function scriptOf(text: string): AtlasLang | null {
  const counts: Record<string, number> = {};
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    let key: string | null = null;
    if (cp >= 0x3040 && cp <= 0x30ff) key = "ja-kana";
    else if (cp >= 0x4e00 && cp <= 0x9fff) key = "han";
    else if (cp >= 0xac00 && cp <= 0xd7af) key = "ko";
    else if (cp >= 0x0600 && cp <= 0x06ff) key = "ar";
    else if (cp >= 0x0400 && cp <= 0x04ff) key = "ru";
    if (key) counts[key] = (counts[key] ?? 0) + 1;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  // Le japonais s'écrit avec kana ET kanji : un kana suffit à le distinguer.
  if ((counts["ja-kana"] ?? 0) > 0) return "ja";
  if ((counts.ko ?? 0) > 0) return "ko";
  if ((counts.ar ?? 0) > 0) return "ar";
  if ((counts.ru ?? 0) > 0) return "ru";
  if ((counts.han ?? 0) > 0) return "zh";
  return null;
}

/**
 * Détection par écriture puis par marqueurs lexicaux. Volontairement
 * conservatrice : en cas de doute, `unknown` avec une confiance basse —
 * l'appelant ne doit alors pas prétendre connaître la langue.
 */
export function detectLanguage(text: string): LanguageDetection {
  const trimmed = text.trim();
  if (!trimmed) {
    return { lang: "unknown", confidence: 0, reasons: ["requête vide"] };
  }
  const script = scriptOf(trimmed);
  if (script) {
    return {
      lang: script,
      confidence: 0.99,
      reasons: [`écriture ${script} détectée`],
    };
  }

  const tokens = words(trimmed);
  const scores: Record<"fr" | "en" | "es" | "pt" | "de" | "it", number> = {
    fr: 0,
    en: 0,
    es: 0,
    pt: 0,
    de: 0,
    it: 0,
  };
  const hits: Record<string, string[]> = {
    fr: [], en: [], es: [], pt: [], de: [], it: [],
  };

  for (const token of tokens) {
    if (FR_MARKERS.has(token)) { scores.fr += token.length > 3 ? 2 : 1; hits.fr.push(token); }
    if (EN_MARKERS.has(token)) { scores.en += token.length > 3 ? 2 : 1; hits.en.push(token); }
    if (ES_MARKERS.has(token)) { scores.es += token.length > 3 ? 2 : 1; hits.es.push(token); }
    if (PT_MARKERS.has(token)) { scores.pt += token.length > 3 ? 2 : 1; hits.pt.push(token); }
    if (DE_MARKERS.has(token)) { scores.de += token.length > 3 ? 2 : 1; hits.de.push(token); }
    if (IT_MARKERS.has(token)) { scores.it += token.length > 3 ? 2 : 1; hits.it.push(token); }
  }

  // Diacritiques discriminants.
  if (/[çœæ]/i.test(trimmed)) { scores.fr += 2.5; hits.fr.push("ç/œ"); }
  if (/[ñ¿¡]/i.test(trimmed)) { scores.es += 3; hits.es.push("ñ/¿/¡"); }
  if (/[ãõ]/i.test(trimmed)) { scores.pt += 2.5; hits.pt.push("ã/õ"); }
  if (/[äöüß]/i.test(trimmed)) { scores.de += 3; hits.de.push("ä/ö/ü/ß"); }
  if (/[ìò]/i.test(trimmed)) { scores.it += 1.5; hits.it.push("ì/ò"); }
  // Accents français (é/è/ê/à/ù) : poids modéré, l'espagnol et l'italien
  // en emploient aussi.
  if (/[éèêàùâîôûëï]/i.test(trimmed)) { scores.fr += 1; hits.fr.push("accent français"); }

  // Terminaisons typiques, uniquement sur des mots longs.
  for (const token of tokens) {
    if (token.length < 5) continue;
    if (/(tion|ment|eux|euse|ait|aient|erais|issons)$/.test(token)) scores.fr += 0.5;
    if (/(ing|ight|ough|ould|tion)$/.test(token)) scores.en += 0.5;
    if (/(ción|dad|mente|ando|iendo)$/.test(token)) scores.es += 0.5;
    if (/(ção|mente|ando|endo|inho|inha)$/.test(token)) scores.pt += 0.5;
    if (/(ung|keit|heit|chen|lich)$/.test(token)) scores.de += 0.5;
    if (/(zione|mente|ando|endo|issimo)$/.test(token)) scores.it += 0.5;
  }

  const entries = Object.entries(scores) as Array<[keyof typeof scores, number]>;
  const sorted = entries.sort((a, b) => b[1] - a[1]);
  const [topLang, topScore] = sorted[0];
  const secondScore = sorted[1]?.[1] ?? 0;
  const totalScore = entries.reduce((sum, [, n]) => sum + n, 0);

  if (topScore <= 0 || totalScore <= 0) {
    return {
      lang: "unknown",
      confidence: 0.15,
      reasons: ["aucun marqueur lexical fiable"],
    };
  }

  // Marge nécessaire : deux langues à égalité ⇒ on ne tranche pas.
  const margin = topScore - secondScore;
  const confidence = Math.max(
    0.2,
    Math.min(0.98, topScore / totalScore - (margin < 1 ? 0.25 : 0)),
  );
  if (margin < 1 && topScore < 4) {
    return {
      lang: "unknown",
      confidence,
      reasons: [`ambiguïté ${topLang}/${sorted[1]?.[0] ?? "?"}`],
    };
  }
  return {
    lang: topLang,
    confidence,
    reasons: [
      `marqueurs ${topLang} : ${hits[topLang].slice(0, 4).join(", ")}`,
      ...(margin < 2 ? ["marge faible avec une autre langue"] : []),
    ],
  };
}

/* ── Correction de requête ─────────────────────────────────────────── */

type CorrectionRule = {
  text: string;
  reason: string;
};

/**
 * Table FERMÉE de corrections attestées. Aucune correction « inventée » :
 * chaque entrée corrige une faute d'accord, d'accent, de contraction ou de
 * ponctuation identifiable.
 */
const PHRASE_CORRECTIONS: Record<string, CorrectionRule> = {
  // Français
  "comment ca vas": {
    text: "Comment ça va ?",
    reason: "« ça va » est à la 3e personne : « ça vas » n'existe pas.",
  },
  "comment ca va": {
    text: "Comment ça va ?",
    reason: "Accents et ponctuation rétablis.",
  },
  "comment sa va": {
    text: "Comment ça va ?",
    reason: "« sa » (possessif) → « ça » (démonstratif).",
  },
  "comment tu vas": {
    text: "Comment tu vas ?",
    reason: "Ponctuation rétablie.",
  },
  "sa va": { text: "Ça va ?", reason: "« sa » → « ça », ponctuation rétablie." },
  "ca va": { text: "Ça va ?", reason: "Accent et ponctuation rétablis." },
  "comme ca": { text: "Comme ça", reason: "Accent rétabli." },
  "tres bien": { text: "Très bien", reason: "Accent rétabli." },
  "cest quoi": { text: "C'est quoi", reason: "Apostrophe rétablie." },
  "c est quoi": { text: "C'est quoi", reason: "Apostrophe rétablie." },
  "quest ce que": { text: "Qu'est-ce que", reason: "Apostrophe et trait d'union rétablis." },
  "qu est ce que": { text: "Qu'est-ce que", reason: "Apostrophe et trait d'union rétablis." },
  "ca marche": { text: "Ça marche", reason: "Accent rétabli." },
  "je kiffe": { text: "Je kiffe", reason: "Casse normalisée." },
  // Anglais (contractions et accords)
  "whats up": { text: "What's up?", reason: "Apostrophe et ponctuation rétablies." },
  "what s up": { text: "What's up?", reason: "Apostrophe et ponctuation rétablies." },
  "whats good": { text: "What's good?", reason: "Apostrophe et ponctuation rétablies." },
  "what s good": { text: "What's good?", reason: "Apostrophe et ponctuation rétablies." },
  "whats going on": { text: "What's going on?", reason: "Apostrophe et ponctuation rétablies." },
  "what s going on": { text: "What's going on?", reason: "Apostrophe et ponctuation rétablies." },
  "hows it going": { text: "How's it going?", reason: "Apostrophe et ponctuation rétablies." },
  "how s it going": { text: "How's it going?", reason: "Apostrophe et ponctuation rétablies." },
  "how are you": { text: "How are you?", reason: "Ponctuation rétablie." },
  "how r u": { text: "How are you?", reason: "Forme SMS développée." },
  "what does it mean": { text: "What does it mean?", reason: "Ponctuation rétablie." },
};

/** Restauration d'accents sûre, mot par mot (français uniquement). */
const FR_WORD_ACCENTS: Record<string, string> = {
  tres: "très",
  etre: "être",
  meme: "même",
  deja: "déjà",
  voila: "voilà",
  ca: "ça",
  coeur: "cœur",
  francais: "français",
  francophone: "francophone",
  apres: "après",
  eleve: "élève",
  ecole: "école",
  etudiant: "étudiant",
  interet: "intérêt",
  probleme: "problème",
  systeme: "système",
  phenomene: "phénomène",
  cinema: "cinéma",
  theatre: "théâtre",
  fetes: "fêtes",
  fete: "fête",
  tete: "tête",
  frere: "frère",
  soeur: "sœur",
  pere: "père",
  mere: "mère",
  marche: "marché", // uniquement en nom ; « ça marche » est traité avant
};

/** Contractions anglaises sûres (jamais de réécriture d'un mot inconnu). */
const EN_CONTRACTIONS: Record<string, string> = {
  dont: "don't",
  cant: "can't",
  wont: "won't",
  aint: "ain't",
  im: "I'm",
  ive: "I've",
  youre: "You're",
  hes: "He's",
  shes: "She's",
  its: "it's",
  theyre: "They're",
  weve: "We've",
  youve: "You've",
  thats: "that's",
  whats: "what's",
  theres: "there's",
  doesnt: "doesn't",
  didnt: "didn't",
  isnt: "isn't",
  wasnt: "wasn't",
  arent: "aren't",
  werent: "weren't",
  couldnt: "couldn't",
  shouldnt: "shouldn't",
  wouldnt: "wouldn't",
  hasnt: "hasn't",
  havent: "haven't",
};

const PREFIX_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /^(c'?est quoi|kesako|qu'?est[- ]ce que c'?est)\s+/i, reason: "Question reformulée en expression." },
  { re: /^(traduction de|traduis|comment dit-on)\s+/i, reason: "Formule de recherche retirée." },
  { re: /^(what does|what is|what's|define|meaning of|translate)\s+/i, reason: "Formule de recherche retirée." },
];
const SUFFIX_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\s+(mean|means|meaning)\s*\?*$/i, reason: "Formule de recherche retirée." },
  { re: /\s+(signification|traduction)\s*\?*$/i, reason: "Formule de recherche retirée." },
];

/**
 * Toutes les raisons de correction réellement produites par le moteur.
 * Exporté pour que la traduction d'Atlas soit liée à la source : une raison
 * ajoutée ici sans correspondance fera échouer `tests/i18nPipelineCopy`.
 */
export const CORRECTION_REASONS: readonly string[] = Array.from(
  new Set([
    ...Object.values(PHRASE_CORRECTIONS).map((rule) => rule.reason),
    ...PREFIX_PATTERNS.map((rule) => rule.reason),
    ...SUFFIX_PATTERNS.map((rule) => rule.reason),
  ]),
);

function capitalizeFirst(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function applyFrenchAccents(surface: string): { text: string; changed: boolean } {
  let changed = false;
  const out = surface
    .split(/(\s+)/)
    .map((token) => {
      if (!token || /^\s+$/.test(token)) return token;
      const match = /^([«"'(\[]*)([\p{L}'-]+)([.,!?;:…»"')\]]*)$/u.exec(token);
      if (!match) return token;
      const [, open, core, close] = match;
      const lower = core.toLowerCase();
      const replacement = FR_WORD_ACCENTS[lower];
      if (!replacement) return token;
      changed = true;
      return `${open}${replacement}${close}`;
    })
    .join("");
  return { text: out, changed };
}

function applyEnglishContractions(surface: string): { text: string; changed: boolean } {
  let changed = false;
  const out = surface
    .split(/(\s+)/)
    .map((token) => {
      if (!token || /^\s+$/.test(token)) return token;
      const match = /^([«"'(\[]*)([\p{L}'-]+)([.,!?;:…»"')\]]*)$/u.exec(token);
      if (!match) return token;
      const [, open, core, close] = match;
      const lower = core.toLowerCase();
      const replacement = EN_CONTRACTIONS[lower];
      if (!replacement) return token;
      changed = true;
      // « I'm » garde sa majuscule ; les autres suivent la casse d'origine.
      const cased =
        replacement.startsWith("I") ? replacement : capitalizeFirst(replacement);
      return `${open}${core[0] === core[0].toUpperCase() ? cased : replacement}${close}`;
    })
    .join("");
  return { text: out, changed };
}

/**
 * Corrige une requête SANS changer son sens :
 *   « Comment ça vas » → « Comment ça va ? »
 *   « what does finna mean » → « finna »
 * Aucune correction n'est tentée sur un mot inconnu.
 */
export function correctQuery(raw: string, detectionOverride?: LanguageDetection): QueryCorrection {
  let working = raw
    .replace(APOSTROPHES, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
  const reasons: string[] = [];

  // Guillemets / ponctuation de saisie isolée.
  working = working.replace(/^[«"'\s]+|[»"'\s]+$/g, "").trim();
  if (!working) {
    const detection = { lang: "unknown" as const, confidence: 0, reasons: ["requête vide"] };
    return { corrected: "", changed: raw.trim().length > 0, detection };
  }

  // Formules de recherche : retirées avant toute analyse.
  for (const { re, reason } of PREFIX_PATTERNS) {
    if (re.test(working)) {
      working = working.replace(re, "").trim();
      reasons.push(reason);
    }
  }
  for (const { re, reason } of SUFFIX_PATTERNS) {
    if (re.test(working)) {
      working = working.replace(re, "").trim();
      reasons.push(reason);
    }
  }

  const key = normalizeExpression(working);
  if (!key) {
    const detection = { lang: "unknown" as const, confidence: 0, reasons: ["ponctuation seule"] };
    return { corrected: working, changed: working !== raw.trim(), detection };
  }

  const rule = PHRASE_CORRECTIONS[key];
  let corrected = working;
  let reason: string | undefined;

  if (rule) {
    corrected = rule.text;
    reason = rule.reason;
  } else {
    const detection = detectionOverride ?? detectLanguage(working);
    if (detection.lang === "fr") {
      const accented = applyFrenchAccents(working);
      if (accented.changed) {
        corrected = accented.text;
        reason = "Accents rétablis.";
      }
    } else if (detection.lang === "en") {
      const contracted = applyEnglishContractions(working);
      if (contracted.changed) {
        corrected = contracted.text;
        reason = "Contractions rétablies.";
      }
    }
  }

  const changed = corrected.trim() !== raw.trim();
  if (reasons.length > 0 && !reason) reason = reasons[0];
  return {
    corrected,
    changed,
    reason: changed ? reason : undefined,
    detection: detectLanguage(corrected),
  };
}

/* ── Plausibilité d'une définition ─────────────────────────────────── */

/**
 * Une définition est plausible si elle partage au moins un mot de contenu
 * avec la requête (ou la cite en entier). Les mots-outils ne comptent pas :
 * sinon « the » suffirait à valider n'importe quoi.
 */
export function isPlausibleDefinition(query: string, candidate: string | undefined | null): boolean {
  if (!candidate) return false;
  const q = contentTokens(query);
  const c = contentTokens(candidate);
  if (q.length === 0 || c.length === 0) return false;

  const normalizedCandidate = normalizeExpression(candidate);
  const normalizedQuery = normalizeExpression(query);
  if (q.length >= 2 && normalizedCandidate.includes(normalizedQuery)) return true;

  const set = new Set(c);
  const overlap = q.filter((t) => set.has(t)).length;
  if (atlasWordCount(query) === 1) {
    // Mot seul : une définition riche peut légitimement ne pas répéter le mot
    // (« finna » → « about to »). Mais on exige qu'elle soit substantielle.
    return set.has(q[0]) || c.length >= 3;
  }
  // Phrase : un seul mot de contenu commun peut suffire (« spin the block »
  // vs « drive around the block »), mais il en faut au moins un.
  return overlap >= 1 && overlap / q.length >= 0.5;
}

/**
 * Une définition communautaire anglaise ne peut pas expliquer une requête
 * française — phrase OU mot isolé. C'est exactement le chemin qui
 * produisait « vodka + jus d'orange » pour « Comment ça vas », et qui
 * pouvait aussi détourner « comment » vers son sens anglais.
 */
export function isCommunityPhraseMismatch(
  _query: string,
  detected: LanguageDetection,
  sourceLang: string | undefined,
  community: boolean,
): boolean {
  if (!community) return false;
  if (!sourceLang || detected.lang === "unknown") return false;
  if (detected.lang === sourceLang) return false;
  // Urban Dictionary répond en anglais : il ne peut parler QUE d'anglais.
  return sourceLang === "en" && detected.lang !== "en";
}

/** Score d'appartenance d'une ligne de base à la requête (0 → 1). */
export function expressionMatchScore(query: string, expression: string): number {
  const q = normalizeExpression(query);
  const e = normalizeExpression(expression);
  if (!q || !e) return 0;
  if (q === e) return 1;
  const qt = words(q);
  const et = words(e);
  if (qt.length === 1) {
    if (e === q) return 1;
    // Frontière de mot exigée : « bad » ne doit pas matcher « badass ».
    if (e.startsWith(`${q} `)) return 0.7;
    return 0;
  }
  if (e.includes(q) || q.includes(e)) {
    const shorter = Math.min(q.length, e.length);
    const longer = Math.max(q.length, e.length);
    return shorter / longer >= 0.6 ? 0.9 : 0.4;
  }
  const qs = new Set(qt);
  const overlap = et.filter((t) => qs.has(t)).length;
  return overlap / Math.max(qt.length, et.length);
}

/* ── Fiches de référence ───────────────────────────────────────────── */

/**
 * Jeu éditorial volontairement COURT et vérifiable. Chaque fiche répond à
 * un cas de la recette : français courant, anglais US/UK, argot rap,
 * expressions ambiguës, contractions, fautes, expressions offensantes et
 * dépendantes du contexte.
 */
export const ATLAS_REFERENCE: AtlasReferenceEntry[] = [
  /* ── Français courant ─────────────────────────────────────────────── */
  {
    expression: "Comment ça va ?",
    key: "comment ca va",
    aliases: ["comment ca vas", "comment sa va", "comment vas tu", "comment tu vas", "ca va"],
    language: "fr",
    variety: "français courant",
    translation: { en: "How are you?", fr: "Comment vas-tu ?" },
    literal: { fr: "Comment est-ce que ça va ?", en: "How is it going?" },
    meaning: {
      fr: "Formule française courante pour demander à quelqu'un comment il va.",
      en: "Standard French way of asking someone how they are.",
    },
    contextual: {
      fr: "S'emploie en arrivant, au début d'une conversation, ou pour prendre des nouvelles. « Ça va ? » est la version familière.",
      en: "Used on arrival, at the start of a conversation, or to check in. “Ça va ?” is the casual version.",
    },
    register: "courant",
    examples: [
      {
        text: "Salut, comment ça va ?",
        translation: { en: "Hi, how are you?" },
      },
      {
        text: "Comment ça va aujourd'hui ?",
        translation: { en: "How are you doing today?" },
      },
    ],
    variants: ["Comment vas-tu ?", "Comment tu vas ?", "Ça va ?"],
    variantsByTarget: {
      en: ["How's it going?", "How are you doing?"],
      fr: ["Comment vas-tu ?", "Comment tu vas ?", "Ça va ?"],
    },
    verified: true,
  },
  {
    expression: "Ça marche",
    key: "ca marche",
    aliases: ["ca roule"],
    language: "fr",
    variety: "français familier",
    translation: { en: "That works / Got it", fr: "D'accord / Entendu" },
    literal: { fr: "Cela fonctionne", en: "It walks / it works" },
    meaning: {
      fr: "Accord ou confirmation : « d'accord », « entendu », « c'est bon ».",
      en: "Agreement or confirmation: “okay”, “got it”, “that works”.",
    },
    register: "familier",
    examples: [
      {
        text: "— On se voit à 18 h ? — Ça marche.",
        translation: { en: "— See you at 6? — Works for me." },
      },
    ],
    variants: ["Ça roule", "C'est bon", "D'accord"],
    verified: true,
  },
  {
    expression: "Nickel",
    key: "nickel",
    language: "fr",
    variety: "français familier",
    translation: { en: "Perfect / All good", fr: "Parfait / Impeccable" },
    meaning: {
      fr: "Se dit de quelque chose de parfait, ou pour approuver : « impeccable ».",
      en: "Said of something perfect, or to approve: “spot on”, “all good”.",
    },
    register: "familier",
    examples: [
      {
        text: "Tout est nickel.",
        translation: { en: "Everything's spot on." },
      },
    ],
    variants: ["Impec", "Parfait", "Impeccable"],
    verified: true,
  },
  {
    expression: "Bouffer",
    key: "bouffer",
    language: "fr",
    variety: "français familier",
    translation: { en: "To eat / to chow down", fr: "Manger" },
    meaning: {
      fr: "Manger — verbe familier, plus relâché que « manger ».",
      en: "To eat — informal, more casual than “manger”.",
    },
    register: "familier",
    examples: [
      {
        text: "On va bouffer un truc ?",
        translation: { en: "Wanna grab something to eat?" },
      },
    ],
    verified: true,
  },
  {
    expression: "Kiffer",
    key: "kiffer",
    language: "fr",
    variety: "français familier",
    translation: { en: "To love / to really enjoy", fr: "Aimer beaucoup" },
    meaning: {
      fr: "Aimer beaucoup, prendre du plaisir : « je kiffe cette chanson ».",
      en: "To really like or enjoy something: “I love this song”.",
    },
    register: "argot",
    examples: [
      {
        text: "Je kiffe cette chanson.",
        translation: { en: "I love this song." },
      },
    ],
    variants: ["Je kiffe grave", "J'adore"],
    verified: true,
  },

  /* ── Anglais américain ───────────────────────────────────────────── */
  {
    expression: "What's up?",
    key: "what s up",
    aliases: ["sup", "wassup"],
    language: "en",
    variety: "anglais américain",
    translation: { fr: "Quoi de neuf ? / Ça va ?", en: "How are you? / What's going on?" },
    meaning: {
      fr: "Salutation familière : « quoi de neuf ? », « ça va ? ». Peut aussi demander ce qui se passe.",
      en: "Casual greeting meaning “how are you?” or “what's going on?”.",
    },
    contextual: {
      fr: "Souvent utilisé comme simple bonjour, sans attendre de réponse détaillée.",
      en: "Often used as a simple hello, without expecting a detailed answer.",
    },
    register: "familier",
    region: "États-Unis",
    examples: [
      {
        text: "Hey man, what's up?",
        translation: { fr: "Salut mec, quoi de neuf ?" },
      },
    ],
    variants: ["Sup?", "What's good?", "How's it going?"],
    verified: true,
  },
  {
    expression: "How are you?",
    key: "how are you",
    aliases: ["how's it going", "how are you doing"],
    language: "en",
    variety: "anglais standard",
    translation: { fr: "Comment ça va ?", en: "Comment ça va ?" },
    meaning: {
      fr: "Question standard pour demander comment quelqu'un va.",
      en: "Standard question asking how someone is.",
    },
    register: "courant",
    examples: [
      {
        text: "Hi, how are you?",
        translation: { fr: "Salut, comment ça va ?" },
      },
    ],
    variants: ["How's it going?", "How are you doing?"],
    verified: true,
  },
  {
    expression: "Finna",
    key: "finna",
    language: "en",
    variety: "anglais américain (AAVE)",
    translation: { fr: "Aller (faire quelque chose) / être sur le point de", en: "About to / going to" },
    meaning: {
      fr: "Marque le futur proche : « je vais faire quelque chose », « je suis sur le point de ».",
      en: "Marks immediate future: “about to do something”.",
    },
    contextual: {
      fr: "Très courant à l'oral et sur les réseaux ; à éviter dans un écrit formel.",
      en: "Very common in speech and online; avoid in formal writing.",
    },
    origin: { fr: "Contraction de « fixing to ».", en: "Contraction of “fixing to”." },
    register: "argot",
    region: "États-Unis (AAVE)",
    examples: [
      {
        text: "I'm finna leave.",
        translation: { fr: "Je vais me casser." },
      },
      {
        text: "She finna call you.",
        translation: { fr: "Elle va t'appeler." },
      },
    ],
    variants: ["gonna", "about to"],
    verified: true,
  },
  {
    expression: "No cap",
    key: "no cap",
    language: "en",
    variety: "argot américain",
    translation: { fr: "Sans mentir / pour de vrai", en: "No lie / for real" },
    literal: { fr: "Pas de casquette", en: "No hat" },
    meaning: {
      fr: "« Je ne mens pas », « pour de vrai ». S'oppose à « cap » (mensonge).",
      en: "“No lie”, “for real”. The opposite of “cap” (a lie).",
    },
    register: "argot",
    region: "États-Unis (argot hip-hop et internet)",
    examples: [
      {
        text: "That movie was fire, no cap.",
        translation: { fr: "Ce film était une tuerie, sans mentir." },
      },
    ],
    variants: ["No lie", "For real"],
    verified: true,
  },
  {
    expression: "On god",
    key: "on god",
    language: "en",
    variety: "argot américain",
    translation: { fr: "Je le jure / promis", en: "I swear / for real" },
    meaning: {
      fr: "Renforce une affirmation : « je le jure », « je t'assure ».",
      en: "Emphasises that something is true: “I swear”, “for real”.",
    },
    register: "argot",
    region: "États-Unis (argot hip-hop et internet)",
    examples: [
      {
        text: "On god, I didn't do it.",
        translation: { fr: "Je le jure, je ne l'ai pas fait." },
      },
    ],
    variants: ["I swear", "No cap"],
    verified: true,
  },
  {
    expression: "Bet",
    key: "bet",
    language: "en",
    variety: "argot américain",
    translation: { fr: "Ça marche / d'accord", en: "Okay / sounds good" },
    meaning: {
      fr: "Interjection d'accord : « ça marche », « entendu ». Le sens premier de « bet » reste « parier ».",
      en: "Interjection meaning “okay”, “sounds good”. The original sense remains “to wager”.",
    },
    contextual: {
      fr: "Le sens dépend du contexte : accord, défi, ou pari au sens propre.",
      en: "Meaning depends on context: agreement, challenge, or a literal wager.",
    },
    register: "argot",
    contextDependent: true,
    examples: [
      {
        text: "— Meet me at 8. — Bet.",
        translation: { fr: "— Rendez-vous à 20 h. — Ça marche." },
      },
    ],
    variants: ["Bet that", "Alright"],
    verified: true,
  },
  {
    expression: "Lowkey",
    key: "lowkey",
    aliases: ["low key"],
    language: "en",
    variety: "argot américain",
    translation: { fr: "Un peu / discrètement", en: "Slightly / secretly" },
    literal: { fr: "À voix basse", en: "At a low key" },
    meaning: {
      fr: "Atténue une affirmation : « un peu », « discrètement », « sans le dire ».",
      en: "Softens a statement: “slightly”, “quietly”, “secretly”.",
    },
    contextual: {
      fr: "Peut atténuer (« lowkey tired » = un peu fatigué) ou signaler un aveu discret.",
      en: "Can soften (“lowkey tired”) or signal a quiet admission.",
    },
    register: "argot",
    contextDependent: true,
    examples: [
      {
        text: "I'm lowkey tired.",
        translation: { fr: "Je suis un peu fatigué." },
      },
    ],
    variants: ["highkey"],
    verified: true,
  },
  {
    expression: "Flex",
    key: "flex",
    language: "en",
    variety: "argot américain",
    translation: { fr: "Frimer / se la raconter", en: "To show off" },
    meaning: {
      fr: "Se vanter, exhiber ce qu'on possède ; le nom « a flex » désigne cette frime.",
      en: "To show off, to boast; “a flex” is the boast itself.",
    },
    register: "argot",
    examples: [
      {
        text: "He's always flexing his new shoes.",
        translation: { fr: "Il frime toujours avec ses nouvelles chaussures." },
      },
    ],
    variants: ["flexing", "a flex"],
    verified: true,
  },
  {
    expression: "Drip",
    key: "drip",
    language: "en",
    variety: "argot américain",
    translation: { fr: "Style / la classe (dans la tenue)", en: "Style / swagger" },
    literal: { fr: "Goutte à goutte", en: "A drop falling" },
    meaning: {
      fr: "Style vestimentaire impressionnant, sens dérivé de « ce qui coule » (les bijoux, la classe).",
      en: "Impressive fashion style; a slang extension of the literal “drip”.",
    },
    register: "argot",
    region: "États-Unis (argot hip-hop)",
    examples: [
      {
        text: "His drip is crazy.",
        translation: { fr: "Son style est incroyable." },
      },
    ],
    verified: true,
  },
  {
    expression: "Spin the block",
    key: "spin the block",
    language: "en",
    variety: "argot américain",
    translation: { fr: "Refaire un tour dans le quartier", en: "To drive back around the block" },
    literal: { fr: "Faire tourner le pâté de maisons", en: "To turn the block" },
    meaning: {
      fr: "Revenir dans le quartier, souvent en voiture. Dans certains contextes de conflit, l'expression peut prendre un sens menaçant.",
      en: "To come back around the neighbourhood, often by car. In some conflict contexts it can carry a threatening sense.",
    },
    contextual: {
      fr: "Le sens dépend fortement de la situation : simple détour, retrouvailles, ou retour hostile.",
      en: "Highly context-dependent: a simple detour, a reunion, or a hostile return.",
    },
    register: "argot",
    region: "États-Unis (argot hip-hop)",
    warning: {
      fr: "Expression liée à des contextes de conflit dans une partie des usages : ne l'emploie pas à la légère.",
      en: "Associated with conflict in some usages: don't use it lightly.",
    },
    contextDependent: true,
    examples: [
      {
        text: "We finna spin the block.",
        translation: { fr: "On va refaire un tour dans le quartier." },
      },
    ],
    verified: true,
  },
  {
    expression: "Opp",
    key: "opp",
    aliases: ["opps"],
    language: "en",
    variety: "argot américain",
    translation: { fr: "Adversaire / rival", en: "Opponent / rival" },
    meaning: {
      fr: "Désigne un adversaire ou un rival, souvent dans un contexte de quartier.",
      en: "An opponent or rival, often in a neighbourhood context.",
    },
    register: "argot",
    region: "États-Unis (argot hip-hop)",
    examples: [
      {
        text: "He's not with us, he's an opp.",
        translation: { fr: "Il n'est pas avec nous, c'est un rival." },
      },
    ],
    verified: true,
  },

  /* ── Anglais britannique ─────────────────────────────────────────── */
  {
    expression: "Innit",
    key: "innit",
    language: "en",
    variety: "anglais britannique",
    translation: { fr: "N'est-ce pas ? / hein ?", en: "Isn't it? / right?" },
    meaning: {
      fr: "Particule de fin de phrase qui cherche l'accord de l'interlocuteur : « n'est-ce pas ? ».",
      en: "Tag particle seeking agreement: “isn't it?”, “right?”.",
    },
    origin: { fr: "Contraction de « isn't it ».", en: "Contraction of “isn't it”." },
    register: "familier",
    region: "Royaume-Uni",
    examples: [
      {
        text: "Cold today, innit?",
        translation: { fr: "Il fait froid aujourd'hui, hein ?" },
      },
    ],
    variants: ["isn't it"],
    verified: true,
  },
  {
    expression: "Wagwan",
    key: "wagwan",
    aliases: ["wag1", "what gwan"],
    language: "en",
    variety: "anglais britannique (Multicultural London English)",
    translation: { fr: "Quoi de neuf ? / Qu'est-ce qui se passe ?", en: "What's going on?" },
    meaning: {
      fr: "Salutation ou question familière : « quoi de neuf ? », « qu'est-ce qui se passe ? ».",
      en: "Casual greeting or question: “what's going on?”.",
    },
    origin: { fr: "Altération de « what's going on ».", en: "Alteration of “what's going on”." },
    register: "argot",
    region: "Royaume-Uni (Londres)",
    examples: [
      {
        text: "Wagwan, bro?",
        translation: { fr: "Quoi de neuf, frère ?" },
      },
    ],
    variants: ["What's going on?", "Sup?"],
    verified: true,
  },
  {
    expression: "Gutted",
    key: "gutted",
    language: "en",
    variety: "anglais britannique",
    translation: { fr: "Dégouté / effondré", en: "Devastated / really disappointed" },
    meaning: {
      fr: "Très déçu ou effondré après un échec ou une mauvaise nouvelle.",
      en: "Extremely disappointed or devastated after bad news.",
    },
    register: "familier",
    region: "Royaume-Uni",
    examples: [
      {
        text: "I'm gutted I missed the show.",
        translation: { fr: "Je suis dégoûté d'avoir raté le concert." },
      },
    ],
    verified: true,
  },
  {
    expression: "Chuffed",
    key: "chuffed",
    language: "en",
    variety: "anglais britannique",
    translation: { fr: "Ravi / content", en: "Delighted / pleased" },
    meaning: {
      fr: "Très content, ravi : « chuffed to bits » = ravi.",
      en: "Very pleased, delighted: “chuffed to bits”.",
    },
    register: "familier",
    region: "Royaume-Uni",
    examples: [
      {
        text: "She was chuffed with her results.",
        translation: { fr: "Elle était ravie de ses résultats." },
      },
    ],
    variants: ["chuffed to bits"],
    verified: true,
  },
  {
    expression: "Knackered",
    key: "knackered",
    language: "en",
    variety: "anglais britannique",
    translation: { fr: "Crevé / épuisé", en: "Exhausted / knackered" },
    meaning: {
      fr: "Complètement épuisé, vidé.",
      en: "Completely exhausted.",
    },
    register: "familier",
    region: "Royaume-Uni",
    examples: [
      {
        text: "I'm knackered after work.",
        translation: { fr: "Je suis crevé après le boulot." },
      },
    ],
    verified: true,
  },
  {
    expression: "Taking the piss",
    key: "taking the piss",
    aliases: ["take the piss"],
    language: "en",
    variety: "anglais britannique",
    translation: { fr: "Se moquer / exagérer (selon le contexte)", en: "Mocking / pushing it (context-dependent)" },
    literal: { fr: "Prendre l'urine", en: "Taking the urine" },
    meaning: {
      fr: "Deux usages : se moquer gentiment de quelqu'un, ou abuser de la patience de quelqu'un.",
      en: "Two uses: gently mocking someone, or taking advantage / pushing your luck.",
    },
    contextual: {
      fr: "Le ton décide du sens : taquinerie entre amis ou reproche réel.",
      en: "Tone decides the meaning: banter between friends or a real complaint.",
    },
    register: "familier",
    region: "Royaume-Uni",
    warning: {
      fr: "Tournure familière, voire vulgaire dans un contexte formel.",
      en: "Informal to vulgar in a formal setting.",
    },
    contextDependent: true,
    examples: [
      {
        text: "Stop taking the piss, mate.",
        translation: { fr: "Arrête de te foutre de moi, mec." },
      },
    ],
    verified: true,
  },
  {
    expression: "Bants",
    key: "bants",
    language: "en",
    variety: "anglais britannique",
    translation: { fr: "Rigolade / délire", en: "Banter / joking around" },
    meaning: {
      fr: "Taquineries et plaisanteries entre amis ; l'ambiance légère d'un groupe.",
      en: "Playful teasing between friends; the light mood of a group.",
    },
    origin: { fr: "Abréviation de « banter ».", en: "Short for “banter”." },
    register: "argot",
    region: "Royaume-Uni",
    examples: [
      {
        text: "It was just bants, don't worry.",
        translation: { fr: "C'était juste pour rire, ne t'inquiète pas." },
      },
    ],
    verified: true,
  },

  /* ── Ambigu / dépendant du contexte ──────────────────────────────── */
  {
    expression: "Sick",
    key: "sick",
    language: "en",
    variety: "anglais (argot)",
    translation: { fr: "Malade / génial (selon le contexte)", en: "Ill / excellent (context-dependent)" },
    meaning: {
      fr: "Sens propre : malade. En argot, surtout jeune : excellent, impressionnant.",
      en: "Literal: ill. In slang, especially youth slang: excellent, impressive.",
    },
    contextual: {
      fr: "« I'm sick » = je suis malade ; « that's sick » = c'est génial. Le sujet et le ton tranchent.",
      en: "“I'm sick” = ill; “that's sick” = excellent. Subject and tone disambiguate.",
    },
    register: "familier",
    contextDependent: true,
    examples: [
      {
        text: "That trick was sick!",
        translation: { fr: "Cette figure était géniale !" },
      },
      {
        text: "I'm sick, I can't come.",
        translation: { fr: "Je suis malade, je ne peux pas venir." },
      },
    ],
    verified: true,
  },
  {
    expression: "Wicked",
    key: "wicked",
    language: "en",
    variety: "anglais britannique",
    translation: { fr: "Génial (UK) / méchant (sens propre)", en: "Excellent (UK slang) / evil (literal)" },
    meaning: {
      fr: "Sens propre : méchant, malveillant. En argot britannique : excellent, génial.",
      en: "Literal: evil. In UK slang: excellent, great.",
    },
    contextual: {
      fr: "« a wicked plan » peut être un plan cruel ou, en UK familier, un plan génial.",
      en: "“A wicked plan” can be cruel, or in UK slang, a brilliant plan.",
    },
    register: "familier",
    region: "Royaume-Uni (sens argotique)",
    contextDependent: true,
    examples: [
      {
        text: "That was a wicked gig.",
        translation: { fr: "C'était un concert génial." },
      },
    ],
    verified: true,
  },
  {
    expression: "Bad",
    key: "bad",
    language: "en",
    variety: "anglais (argot)",
    translation: { fr: "Mauvais / très bon (selon la variété et le contexte)", en: "Bad / very good (context-dependent)" },
    meaning: {
      fr: "Sens courant : mauvais. Dans certains usages argotiques, « bad » peut signifier « très bon », mais ce n'est ni général ni garanti.",
      en: "Usual meaning: bad. In some slang usages “bad” can mean “very good”, but this is neither general nor guaranteed.",
    },
    contextual: {
      fr: "Ne suppose jamais « excellent » par défaut : le sens courant reste « mauvais ».",
      en: "Never assume “excellent” by default: the usual meaning remains “bad”.",
    },
    register: "courant",
    contextDependent: true,
    examples: [
      {
        text: "That's a bad idea.",
        translation: { fr: "C'est une mauvaise idée." },
      },
    ],
    verified: true,
  },
  {
    expression: "Plug",
    key: "plug",
    language: "en",
    variety: "anglais (argot)",
    translation: { fr: "Contact / fournisseur (argot) ; prise (sens propre)", en: "Supplier / connection (slang); electrical plug (literal)" },
    meaning: {
      fr: "En argot : la personne qui fournit un produit. Sens propre : une prise électrique.",
      en: "Slang: the person who supplies something. Literal: an electrical plug.",
    },
    contextual: {
      fr: "Le contexte commercial ou technique décide du sens.",
      en: "Commercial or technical context decides the meaning.",
    },
    register: "argot",
    contextDependent: true,
    examples: [
      {
        text: "He's my plug for sneakers.",
        translation: { fr: "C'est mon contact pour les baskets." },
      },
    ],
    verified: true,
  },
  {
    expression: "That's cold",
    key: "that s cold",
    language: "en",
    variety: "anglais américain (argot)",
    translation: { fr: "C'est cruel / c'est chaud (selon le contexte)", en: "That's harsh / that's impressive (context-dependent)" },
    meaning: {
      fr: "Souvent : sans pitié, cruel. Peut aussi saluer un geste impressionnant ou un sang-froid.",
      en: "Often: ruthless, harsh. Can also praise an impressive or ice-cold move.",
    },
    contextual: {
      fr: "Sans contexte, on ne peut pas trancher entre reproche et admiration.",
      en: "Without context, you cannot decide between criticism and admiration.",
    },
    register: "argot",
    contextDependent: true,
    examples: [
      {
        text: "You didn't even say goodbye? That's cold.",
        translation: { fr: "Tu n'as même pas dit au revoir ? C'est cruel." },
      },
    ],
    verified: true,
  },
  {
    expression: "It slaps",
    key: "it slaps",
    language: "en",
    variety: "argot américain",
    translation: { fr: "Ça déchire / c'est excellent", en: "It's really good" },
    literal: { fr: "Ça gifle", en: "It hits" },
    meaning: {
      fr: "Se dit d'une chanson ou d'un plat qui est excellent.",
      en: "Said of a song or food that is excellent.",
    },
    register: "argot",
    examples: [
      {
        text: "This song slaps.",
        translation: { fr: "Cette chanson déchire." },
      },
    ],
    verified: true,
  },

  /* ── Contractions ────────────────────────────────────────────────── */
  {
    expression: "Whatcha",
    key: "whatcha",
    language: "en",
    variety: "anglais oral",
    translation: { fr: "Qu'est-ce que tu… / qu'est-ce que vous…", en: "What are you / what have you" },
    meaning: {
      fr: "Forme orale contractée de « what are you » ou « what have you ».",
      en: "Spoken contraction of “what are you” or “what have you”.",
    },
    origin: { fr: "Contraction de « what are you » / « what have you ».", en: "Contraction of “what are you” / “what have you”." },
    register: "familier",
    examples: [
      {
        text: "Whatcha doing?",
        translation: { fr: "Qu'est-ce que tu fais ?" },
      },
    ],
    variants: ["What are you", "What have you"],
    verified: true,
  },
  {
    expression: "Gonna",
    key: "gonna",
    language: "en",
    variety: "anglais oral",
    translation: { fr: "Aller (faire quelque chose)", en: "Going to" },
    meaning: {
      fr: "Forme orale de « going to », marque le futur proche.",
      en: "Spoken form of “going to”, marking near future.",
    },
    origin: { fr: "Contraction de « going to ».", en: "Contraction of “going to”." },
    register: "familier",
    examples: [
      {
        text: "I'm gonna call you.",
        translation: { fr: "Je vais t'appeler." },
      },
    ],
    verified: true,
  },
  {
    expression: "Wanna",
    key: "wanna",
    language: "en",
    variety: "anglais oral",
    translation: { fr: "Vouloir (faire quelque chose)", en: "Want to" },
    meaning: {
      fr: "Forme orale de « want to » : vouloir faire quelque chose.",
      en: "Spoken form of “want to”.",
    },
    origin: { fr: "Contraction de « want to ».", en: "Contraction of “want to”." },
    register: "familier",
    examples: [
      {
        text: "Wanna grab coffee?",
        translation: { fr: "Tu veux prendre un café ?" },
      },
    ],
    verified: true,
  },
  {
    expression: "Ain't",
    key: "ain t",
    language: "en",
    variety: "anglais familier",
    translation: { fr: "N'est pas / n'ai pas / n'as pas (familier)", en: "Am not / is not / are not / have not" },
    meaning: {
      fr: "Contraction familière de « am not », « is not », « are not » ou « have not ». Non standard à l'écrit formel.",
      en: "Informal contraction of “am not”, “is not”, “are not” or “have not”. Non-standard in formal writing.",
    },
    register: "familier",
    warning: {
      fr: "Forme non standard : à éviter dans un écrit formel ou un examen.",
      en: "Non-standard: avoid in formal writing or exams.",
    },
    examples: [
      {
        text: "It ain't over.",
        translation: { fr: "Ce n'est pas fini." },
      },
    ],
    verified: true,
  },

  /* ── Offensant ───────────────────────────────────────────────────── */
  {
    expression: "Bitch",
    key: "bitch",
    language: "en",
    variety: "anglais (vulgaire)",
    translation: { fr: "Insulte vulgaire (à ne pas employer)", en: "Vulgar insult" },
    meaning: {
      fr: "Insulte vulgaire, historiquement dirigée contre les femmes. Peut circuler entre proches comme une taquinerie, mais reste dégradante et son usage public est risqué.",
      en: "Vulgar insult, historically directed at women. It can circulate as banter between close friends, but it remains degrading and risky in public use.",
    },
    contextual: {
      fr: "Le contexte ne neutralise jamais complètement l'insulte : ne l'emploie pas si tu n'es pas sûr du registre.",
      en: "Context never fully neutralises the insult: don't use it unless you are sure of the register.",
    },
    register: "vulgaire",
    offensive: true,
    contextDependent: true,
    warning: {
      fr: "Avertissement : terme vulgaire et offensant. Ne l'emploie pas en public, au travail ou avec une personne que tu ne connais pas.",
      en: "Warning: vulgar and offensive. Don't use it in public, at work, or with someone you don't know.",
    },
    examples: [],
    verified: true,
  },
];

/* Index construit une fois : clé + alias normalisés. */
const REFERENCE_INDEX: Map<string, AtlasReferenceEntry> = (() => {
  const map = new Map<string, AtlasReferenceEntry>();
  for (const entry of ATLAS_REFERENCE) {
    map.set(entry.key, entry);
    for (const alias of entry.aliases ?? []) {
      const k = normalizeExpression(alias);
      if (k) map.set(k, entry);
    }
  }
  return map;
})();

/** Trouve une fiche de référence par forme normalisée (clé ou alias). */
export function findAtlasReference(query: string): AtlasReferenceEntry | undefined {
  return REFERENCE_INDEX.get(normalizeExpression(query));
}

function pickLocalized(value: Partial<Record<"fr" | "en", string>> | undefined, target: string): string | undefined {
  if (!value) return undefined;
  if (target === "fr") return value.fr ?? value.en;
  return value.en ?? value.fr;
}

function referenceToCandidate(entry: AtlasReferenceEntry, target: string): AtlasCandidate {
  const firstExample = entry.examples[0];
  const natural = pickLocalized(entry.translation, target);
  return {
    expression: entry.expression,
    meaning: pickLocalized(entry.meaning, target) ?? entry.meaning.en,
    meaningLang: target === "fr" ? "fr" : "en",
    literal: pickLocalized(entry.literal, target),
    example: firstExample?.text,
    contextual: pickLocalized(entry.contextual, target),
    naturalTranslation: natural,
    naturalTranslationLang: target === "fr" ? "fr" : "en",
    register: entry.register,
    region: entry.region,
    language: entry.language,
    variants:
      (target === "fr" ? entry.variantsByTarget?.fr : entry.variantsByTarget?.en) ??
      entry.variants,
    warning: pickLocalized(entry.warning, target),
    origin: pickLocalized(entry.origin, target),
    source: "reference",
    community: false,
    verified: entry.verified,
    offensive: entry.offensive,
    contextDependent: entry.contextDependent,
    examples: entry.examples,
  };
}

/* ── Analyse complète ──────────────────────────────────────────────── */

export type AnalyzeAtlasInput = {
  raw: string;
  baseRows?: AtlasBaseRow[] | null;
  dictEntry?: AtlasDictionaryEntry | null;
  /** Langue réellement utilisée pour interroger le dictionnaire. */
  dictionaryLanguage?: string;
  /** Langue cible de la fiche. */
  targetLang: string;
  /** Langues d'apprentissage — informative, jamais utilisée pour deviner. */
  learningLangs?: readonly string[];
};

/**
 * Décide QUELLE source peut parler de la requête. Une source écartée est
 * conservée dans `rejected` avec sa raison : l'interface peut l'expliquer
 * sans jamais afficher un contenu hors sujet.
 */
export function analyzeAtlasQuery({
  raw,
  baseRows,
  dictEntry,
  dictionaryLanguage,
  targetLang,
  learningLangs,
}: AnalyzeAtlasInput): AtlasAnalysis {
  const correction = correctQuery(raw);
  const corrected = correction.corrected || raw.trim();
  const detection = correction.detection;
  const rejected: AtlasAnalysis["rejected"] = [];
  const notes: string[] = [];

  // 1) Référence éditoriale : prioritaire, car elle est vérifiée.
  const reference = findAtlasReference(corrected) ?? findAtlasReference(raw);
  if (reference) {
    // Une fiche éditoriale est plus fiable que la détection lexicale : si
    // celle-ci hésite, on adopte la langue de la fiche (fait vérifié).
    const refDetection: LanguageDetection =
      detection.lang === reference.language || detection.confidence >= 0.6
        ? detection
        : {
            lang: reference.language,
            confidence: 0.8,
            reasons: ["langue de la fiche de référence"],
          };
    if (dictEntry && !isPlausibleDefinition(corrected, `${dictEntry.expression} ${dictEntry.meaning}`)) {
      rejected.push({
        source: dictEntry._src ?? "dictionary",
        expression: dictEntry.expression,
        reason: "définition sans rapport avec la requête",
      });
    }
    if (learningLangs && learningLangs.length > 0) {
      notes.push("Fiche de référence, indépendante des langues d'apprentissage.");
    }
    return {
      raw,
      corrected,
      correction,
      detection: refDetection,
      status: "reference",
      entry: referenceToCandidate(reference, targetLang),
      reference,
      rejected,
      contextDependent: reference.contextDependent === true,
      notes,
    };
  }

  // 2) Base locale : uniquement une expression qui correspond vraiment.
  let bestBase: { row: AtlasBaseRow; score: number } | null = null;
  for (const row of baseRows ?? []) {
    const score = expressionMatchScore(corrected, row.expression);
    if (score < 0.6) continue;
    if (!isPlausibleDefinition(corrected, `${row.expression} ${row.meaning}`) && score < 0.9) {
      rejected.push({
        source: "base",
        expression: row.expression,
        reason: "sens sans rapport avec la requête",
      });
      continue;
    }
    if (!bestBase || score > bestBase.score) bestBase = { row, score };
  }
  if (bestBase) {
    const row = bestBase.row;
    return {
      raw,
      corrected,
      correction,
      detection,
      status: "base",
      entry: {
        expression: row.expression,
        meaning: row.meaning,
        meaningLang: row.meaningLang ?? "fr",
        literal: row.literal,
        example: row.example ?? row.context,
        context: row.context,
        contextual: row.context,
        register: row.register,
        region: row.region,
        language: row.language,
        source: "base",
        community: (row.meaningLang ?? "fr") === "en" && row.register === "internet",
        verified: false,
      },
      rejected,
      contextDependent: false,
      notes,
    };
  }

  // 3) Dictionnaire : langue ET sujet doivent correspondre.
  if (dictEntry) {
    const community = dictEntry._src === "ud";
    const candidateLanguage = dictionaryLanguage ?? detection.lang;
    const languageMismatch = isCommunityPhraseMismatch(
      corrected,
      detection,
      candidateLanguage,
      community,
    );
    if (languageMismatch) {
      rejected.push({
        source: dictEntry._src ?? "dictionary",
        expression: dictEntry.expression,
        reason: `définition ${candidateLanguage} pour une requête ${detection.lang}`,
      });
    } else if (!isPlausibleDefinition(corrected, `${dictEntry.expression} ${dictEntry.meaning}`)) {
      rejected.push({
        source: dictEntry._src ?? "dictionary",
        expression: dictEntry.expression,
        reason: "définition sans rapport avec la requête",
      });
    } else {
      if (community) {
        notes.push(
          "Définition communautaire (Urban Dictionary) : non vérifiée, à lire avec recul.",
        );
      }
      return {
        raw,
        corrected,
        correction,
        detection,
        status: "dictionary",
        entry: {
          expression: dictEntry.expression || corrected,
          meaning: dictEntry.meaning,
          meaningLang: community ? "en" : "fr",
          example: dictEntry.example,
          context: dictEntry.context,
          contextual: dictEntry.context,
          register: dictEntry.register,
          region: dictEntry.region,
          source: "dictionary",
          community,
          verified: false,
        },
        rejected,
        contextDependent: false,
        notes,
      };
    }
  }

  if (rejected.length > 0) {
    notes.push(
      "Une ou plusieurs sources ont été écartées parce qu'elles ne parlaient pas de la même expression.",
    );
  }
  return {
    raw,
    corrected,
    correction,
    detection,
    status: "unknown",
    rejected,
    contextDependent: false,
    notes,
  };
}
