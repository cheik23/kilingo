import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  needsFocusOnboarding,
  type LanguagesSnapshot,
} from "../src/lib/onboardingGate";

/* ═══════════════════════════════════════════════════════════════════════
   ONBOARDING — PORTE D'ENTRÉE (régression P0)

   Défaut corrigé : `AppShell` déclenchait l'onboarding sur
   `myLanguages.rows.length === 0` alors que la règle est « aucune langue de
   focus ACTIVE ». Un compte dont toutes les langues ont été désactivées
   (FocusDialog, `learning.switchFocus`) garde ses lignes `userLanguages` :
   l'onboarding ne se déclenchait donc jamais, alors que les quiz, cartes et
   recommandations n'avaient plus de langue de travail.

   Le prédicat est pur et vit dans `src/lib/onboardingGate.ts` : ces tests
   l'exercent sur les quatre états réels, puis vérifient qu'AppShell l'utilise.
   ═══════════════════════════════════════════════════════════════════════ */

const row = (language: string, active: boolean) => ({ language, active });

describe("règle métier : le FOCUS actif décide, pas le nombre de lignes", () => {
  test("1. nouvel utilisateur sans aucune langue → onboarding", () => {
    const snapshot: LanguagesSnapshot = { rows: [], activeFocus: [] };
    expect(needsFocusOnboarding(snapshot)).toBe(true);
  });

  test("2. langues enregistrées mais AUCUN focus actif → onboarding (régression)", () => {
    const snapshot: LanguagesSnapshot = {
      rows: [row("en", false), row("es", false)],
      activeFocus: [],
    };
    // C'est exactement le cas que `rows.length === 0` ratait.
    expect(needsFocusOnboarding(snapshot)).toBe(true);
  });

  test("3. focus actif présent → pas d'onboarding", () => {
    const snapshot: LanguagesSnapshot = {
      rows: [row("en", true)],
      activeFocus: ["en"],
    };
    expect(needsFocusOnboarding(snapshot)).toBe(false);
  });

  test("3 bis. deux focus actifs (plafond métier) → pas d'onboarding", () => {
    const snapshot: LanguagesSnapshot = {
      rows: [row("en", true), row("ar", true)],
      activeFocus: ["en", "ar"],
    };
    expect(needsFocusOnboarding(snapshot)).toBe(false);
  });

  test("4. chargement (`undefined`) et visiteur non connecté (`null`) → aucune décision", () => {
    expect(needsFocusOnboarding(undefined)).toBe(false);
    expect(needsFocusOnboarding(null)).toBe(false);
  });
});

describe("câblage : AppShell passe bien par le prédicat", () => {
  const appShell = readFileSync(
    join(process.cwd(), "src/components/learner/AppShell.tsx"),
    "utf8",
  );

  test("la porte utilise needsFocusOnboarding(myLanguages)", () => {
    expect(appShell).toMatch(
      /const needsOnboarding = needsFocusOnboarding\(myLanguages\);/,
    );
  });

  test("plus aucune porte calculée sur rows.length", () => {
    expect(appShell).not.toMatch(/needsOnboarding\s*=\s*[^;]*rows\.length/);
  });
});
