import { describe, expect, test } from "bun:test";
import {
  ATLAS_REFERENCE,
  analyzeAtlasQuery,
  atlasWordCount,
  correctQuery,
  detectLanguage,
  expressionMatchScore,
  findAtlasReference,
  isCommunityPhraseMismatch,
  isPlausibleDefinition,
  normalizeExpression,
} from "../src/lib/atlasLinguistics";

/* ═══════════════════════════════════════════════════════════════════════
   ATLAS — non-hallucination et compréhension

   Ces tests verrouillent le défaut constaté en recette : la requête
   française « Comment ça vas » affichait la définition Urban Dictionary
   d'un « screwdriver » (jus d'orange + vodka). La correction doit être
   réelle, pas cosmétique.
   ═══════════════════════════════════════════════════════════════════════ */

/** Définition réelle renvoyée par Urban Dictionary pour ce terme (preuve). */
const UD_VODKA_DEFINITION =
  "It's an orange juice mixed with vodka. You don't make one for yourself but others and when you give it to them, you say: Comment ca vas which is French for cheers.";

describe("detectLanguage — écriture et marqueurs", () => {
  test("« Comment ça vas » est détecté français avec une confiance haute", () => {
    const d = detectLanguage("Comment ça vas");
    expect(d.lang).toBe("fr");
    expect(d.confidence).toBeGreaterThan(0.6);
    expect(d.reasons.join(" ")).toContain("fr");
  });

  test("les écritures non latines sont reconnues", () => {
    expect(detectLanguage("你好，最近怎么样？").lang).toBe("zh");
    expect(detectLanguage("こんにちは元気ですか").lang).toBe("ja");
    expect(detectLanguage("안녕하세요").lang).toBe("ko");
    expect(detectLanguage("مرحبا كيف حالك").lang).toBe("ar");
    expect(detectLanguage("Привет, как дела?").lang).toBe("ru");
  });

  test("anglais US, espagnol, allemand, italien", () => {
    expect(detectLanguage("What's up, how are you doing?").lang).toBe("en");
    expect(detectLanguage("¿Cómo estás, amigo?").lang).toBe("es");
    expect(detectLanguage("Ich bin müde und nicht bereit").lang).toBe("de");
    expect(detectLanguage("Come stai oggi").lang).toBe("it");
  });

  test("une chaîne vide ou sans marqueur ne prétend pas connaître la langue", () => {
    expect(detectLanguage("").lang).toBe("unknown");
    expect(detectLanguage("zzzz").lang).toBe("unknown");
  });
});

describe("correctQuery — corrections déterministes", () => {
  test("CAS OBLIGATOIRE : « Comment ça vas » → « Comment ça va ? »", () => {
    const c = correctQuery("Comment ça vas");
    expect(c.corrected).toBe("Comment ça va ?");
    expect(c.changed).toBe(true);
    expect(c.reason ?? "").toContain("3e personne");
    expect(c.detection.lang).toBe("fr");
  });

  test("une forme déjà correcte n'est pas signalée comme corrigée", () => {
    const c = correctQuery("Comment ça va ?");
    expect(c.corrected).toBe("Comment ça va ?");
    expect(c.changed).toBe(false);
  });

  test("accents et ponctuation français rétablis", () => {
    expect(correctQuery("tres bien").corrected).toBe("Très bien");
    expect(correctQuery("ca va").corrected).toBe("Ça va ?");
    expect(correctQuery("comment sa va").corrected).toBe("Comment ça va ?");
  });

  test("contractions anglaises rétablies", () => {
    expect(correctQuery("whats up").corrected).toBe("What's up?");
    expect(correctQuery("how s it going").corrected).toBe("How's it going?");
    expect(correctQuery("I dont know").corrected).toContain("don't");
  });

  test("les formules de recherche sont retirées sans toucher à l'expression", () => {
    const en = correctQuery("what does finna mean");
    expect(en.corrected).toBe("finna");
    expect(en.changed).toBe(true);

    const fr = correctQuery("c'est quoi finna");
    expect(fr.corrected).toBe("finna");
  });

  test("aucune correction inventée sur une expression inconnue", () => {
    const c = correctQuery("spin the block");
    expect(normalizeExpression(c.corrected)).toBe("spin the block");
    expect(c.changed).toBe(false);
  });
});

describe("plausibilité — une définition hors sujet est rejetée", () => {
  test("la définition vodka ne parle pas de « comment ça va »", () => {
    expect(isPlausibleDefinition("comment ça va", UD_VODKA_DEFINITION)).toBe(false);
  });

  test("deux expressions qui se ressemblent ne sont pas confondues", () => {
    // « bad » ne doit pas absorber « badass » ; un vrai composé reste proche.
    expect(expressionMatchScore("bad", "badass")).toBe(0);
    expect(expressionMatchScore("bad", "bad idea")).toBeGreaterThan(0.6);
    expect(expressionMatchScore("spin the block", "spin the block again")).toBeGreaterThan(0.6);
  });

  test("un vrai sens partage des mots de contenu", () => {
    expect(
      isPlausibleDefinition(
        "spin the block",
        "To drive around the block again, often returning to the same neighbourhood.",
      ),
    ).toBe(true);
  });

  test("une définition communautaire anglaise ne peut pas expliquer une phrase française", () => {
    const d = detectLanguage("Comment ça vas");
    expect(isCommunityPhraseMismatch("Comment ça vas", d, "en", true)).toBe(true);
    expect(isCommunityPhraseMismatch("what's up", detectLanguage("what's up"), "en", true)).toBe(false);
    expect(isCommunityPhraseMismatch("comment ça va", d, "fr", false)).toBe(false);
    // Même un mot isolé français ne doit pas recevoir une définition UD anglaise.
    expect(isCommunityPhraseMismatch("comment", detectLanguage("comment"), "en", true)).toBe(true);
    expect(isCommunityPhraseMismatch("drip", detectLanguage("drip"), "en", true)).toBe(false);
  });
});

describe("CAS OBLIGATOIRE — « Comment ça vas » vers l'anglais", () => {
  const analysis = analyzeAtlasQuery({
    raw: "Comment ça vas",
    targetLang: "en",
    dictEntry: {
      expression: "Comment ça vas",
      meaning: UD_VODKA_DEFINITION,
      _src: "ud",
    },
    dictionaryLanguage: "en",
  });

  test("l'expression est corrigée", () => {
    expect(analysis.corrected).toBe("Comment ça va ?");
    expect(analysis.correction.changed).toBe(true);
  });

  test("la traduction naturelle est « How are you? »", () => {
    expect(analysis.status).toBe("reference");
    expect(analysis.entry?.naturalTranslation).toMatch(/how are you/i);
  });

  test("une variante naturelle est proposée", () => {
    expect((analysis.entry?.variants ?? []).join(" ")).toMatch(/how's it going/i);
  });

  test("l'explication est celle d'une formule de salutation", () => {
    expect(analysis.entry?.meaning).toMatch(/French way of asking|comment/i);
  });

  test("AUCUNE trace de vodka, jus d'orange, cocktail ou origine inventée", () => {
    const rendered = JSON.stringify(analysis.entry ?? {});
    expect(rendered.toLowerCase()).not.toContain("vodka");
    expect(rendered.toLowerCase()).not.toContain("orange juice");
    expect(rendered.toLowerCase()).not.toContain("cocktail");
    expect(rendered.toLowerCase()).not.toContain("screwdriver");
  });
});

describe("rejet d'une définition communautaire hors sujet (sans fiche)", () => {
  const analysis = analyzeAtlasQuery({
    raw: "quelle heure est-il",
    targetLang: "en",
    dictionaryLanguage: "en",
    dictEntry: {
      expression: "quelle heure est-il",
      meaning: UD_VODKA_DEFINITION,
      _src: "ud",
    },
  });

  test("aucune fiche n'est fabriquée", () => {
    expect(analysis.status).toBe("unknown");
    expect(analysis.entry).toBeUndefined();
  });

  test("la source est écartée avec une raison lisible", () => {
    expect(analysis.rejected.length).toBeGreaterThan(0);
    expect(analysis.rejected[0]?.reason).toMatch(/fr|rapport/);
  });
});

describe("couverture linguistique obligatoire", () => {
  const cases: Array<{ raw: string; category: string }> = [
    { raw: "comment ça va", category: "français courant" },
    { raw: "ça marche", category: "français courant" },
    { raw: "nickel", category: "français courant" },
    { raw: "bouffer", category: "français courant" },
    { raw: "kiffer", category: "français courant" },
    { raw: "what's up", category: "anglais US" },
    { raw: "finna", category: "anglais US" },
    { raw: "no cap", category: "argot rap US" },
    { raw: "on god", category: "argot rap US" },
    { raw: "bet", category: "argot US ambigu" },
    { raw: "lowkey", category: "argot US" },
    { raw: "flex", category: "argot rap US" },
    { raw: "drip", category: "argot rap US" },
    { raw: "spin the block", category: "argot rap US" },
    { raw: "opp", category: "argot rap US" },
    { raw: "innit", category: "anglais UK" },
    { raw: "wagwan", category: "argot UK" },
    { raw: "gutted", category: "anglais UK" },
    { raw: "chuffed", category: "anglais UK" },
    { raw: "knackered", category: "anglais UK" },
    { raw: "taking the piss", category: "argot UK" },
    { raw: "bants", category: "argot UK" },
    { raw: "sick", category: "ambigu" },
    { raw: "wicked", category: "ambigu" },
    { raw: "bad", category: "ambigu" },
    { raw: "plug", category: "ambigu" },
    { raw: "whatcha", category: "contraction" },
    { raw: "gonna", category: "contraction" },
    { raw: "wanna", category: "contraction" },
    { raw: "ain't", category: "contraction" },
    { raw: "bitch", category: "offensant" },
    { raw: "that's cold", category: "dépendant du contexte" },
    { raw: "it slaps", category: "dépendant du contexte" },
  ];

  for (const { raw, category } of cases) {
    test(`${category} — « ${raw} » a une fiche de référence réelle`, () => {
      const analysis = analyzeAtlasQuery({ raw, targetLang: "fr" });
      expect(analysis.status).toBe("reference");
      expect(analysis.entry?.meaning.length).toBeGreaterThan(10);
      expect(analysis.entry?.verified).toBe(true);
    });
  }

  test("l'expression offensante porte un avertissement explicite", () => {
    const analysis = analyzeAtlasQuery({ raw: "bitch", targetLang: "fr" });
    expect(analysis.entry?.offensive).toBe(true);
    expect(analysis.entry?.warning ?? "").toMatch(/vulgaire|offensant/i);
  });

  test("les expressions dépendantes du contexte le déclarent", () => {
    for (const raw of ["sick", "wicked", "bad", "plug", "bet", "that's cold", "spin the block"]) {
      const analysis = analyzeAtlasQuery({ raw, targetLang: "fr" });
      expect(analysis.contextDependent).toBe(true);
    }
  });

  test("« comment ça vas » avec faute trouve la même fiche", () => {
    const analysis = analyzeAtlasQuery({ raw: "comment ça vas", targetLang: "fr" });
    expect(analysis.status).toBe("reference");
    expect(analysis.entry?.expression).toBe("Comment ça va ?");
  });
});

describe("intégrité du jeu de référence", () => {
  test("clés et alias uniques (aucune collision silencieuse)", () => {
    const seen = new Map<string, string>();
    for (const entry of ATLAS_REFERENCE) {
      for (const candidate of [entry.key, ...(entry.aliases ?? [])]) {
        const key = normalizeExpression(candidate);
        expect(seen.has(key)).toBe(false);
        seen.set(key, entry.expression);
      }
    }
  });

  test("chaque fiche a un sens fr ET en, et au moins une traduction", () => {
    for (const entry of ATLAS_REFERENCE) {
      expect(entry.meaning.fr.length).toBeGreaterThan(5);
      expect(entry.meaning.en.length).toBeGreaterThan(5);
      const hasTranslation =
        Boolean(entry.translation.fr) || Boolean(entry.translation.en);
      expect(hasTranslation).toBe(true);
    }
  });

  test("aucune origine n'est inventée : le champ reste absent par défaut", () => {
    const withOrigin = ATLAS_REFERENCE.filter((e) => e.origin);
    for (const entry of withOrigin) {
      expect(entry.verified).toBe(true);
    }
    // Seules les contractions/altérations réellement établies en portent une.
    expect(withOrigin.length).toBeLessThanOrEqual(8);
  });

  test("aucune fiche ne mentionne la définition vodka", () => {
    const all = JSON.stringify(ATLAS_REFERENCE).toLowerCase();
    expect(all).not.toContain("vodka");
    expect(all).not.toContain("orange juice");
  });

  test("findAtlasReference ignore accents, casse et ponctuation", () => {
    expect(findAtlasReference("COMMENT ÇA VAS")?.expression).toBe("Comment ça va ?");
    expect(findAtlasReference("comment ca va")?.expression).toBe("Comment ça va ?");
    expect(findAtlasReference("What’s Up")?.expression).toBe("What's up?");
    expect(findAtlasReference("How's it going?")?.expression).toBe("How are you?");
    expect(findAtlasReference("expression totalement inconnue")).toBeUndefined();
  });

  test("atlasWordCount compte les mots réels", () => {
    expect(atlasWordCount("Comment ça vas")).toBe(3);
    expect(atlasWordCount("  ")).toBe(0);
  });
});
