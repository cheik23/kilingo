import { describe, expect, test } from "bun:test";
import { getAtlasUiCopy } from "@/lib/i18n.atlas";
import { translateFor } from "@/lib/i18n";

const TRANSLATED = ["en", "es", "de", "pt", "ja", "zh", "ar", "ru"] as const;

describe("Atlas — libellés de fiche", () => {
  test("les huit langues non africaines portent une copie réellement traduite", () => {
    const fr = getAtlasUiCopy("fr");
    for (const code of TRANSLATED) {
      const copy = getAtlasUiCopy(code);
      expect(Object.keys(copy).sort()).toEqual(Object.keys(fr).sort());
      expect(copy).not.toBe(fr);
      expect(copy.corrected).not.toBe(fr.corrected);
      expect(copy.realMeaning).not.toBe(fr.realMeaning);
    }
  });

  test("les clés sont fusionnées sous atlas.ui, jamais à la racine", async () => {
    // Laisse passer le queueMicrotask qui applique les overlays.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(translateFor("en", "atlas.ui.realMeaning")).toBe("Actual meaning");
    expect(translateFor("fr", "atlas.ui.realMeaning")).toBe("Sens réel");
    expect(translateFor("sw", "atlas.ui.realMeaning")).toBe("Maana halisi");
    expect(translateFor("en", "atlas.ui.slangCount", { count: 2 })).toContain("2");
    expect(translateFor("en", "atlas.ui.realMeaning")).not.toContain("atlas.ui");
  });

  test("une langue africaine sans overlay reçoit la complétion, sans clé manquante", () => {
    const fr = getAtlasUiCopy("fr");
    for (const code of ["sw", "ln", "ha", "yo", "zu", "wo"] as const) {
      // L'overlay Atlas n'existe pas encore pour ces langues : la clé est
      // fournie par COMPLETION et ne doit jamais rester française.
      expect(translateFor(code, "atlas.ui.realMeaning")).not.toBe(
        translateFor("fr", "atlas.ui.realMeaning"),
      );
      expect(translateFor(code, "atlas.ui.realMeaning").trim().length).toBeGreaterThan(1);
    }
    for (const value of Object.values(fr)) {
      expect(typeof value).toBe("string");
      expect(value.length).toBeGreaterThan(0);
    }
  });
});
