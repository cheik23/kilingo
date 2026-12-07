/**
 * ATLAS — une réponse n'appartient qu'à sa requête.
 *
 * Défaut verrouillé ici : sans estampille, la définition du terme A restait
 * affichée sous le terme B pendant le chargement de B (et une réponse tardive
 * de A pouvait écraser B). Ces tests exercent la dérivation PURE utilisée par
 * l'écran ; ils ne remplacent pas le banc navigateur, ils fixent le contrat.
 */
import { describe, expect, test } from "bun:test";

import { keyedPending, keyedValue, type KeyedAnswer } from "../src/lib/keyedAnswer";

type Entry = { meaning: string };

const answerA: KeyedAnswer<Entry | null> = {
  key: "comment ça va\u0000fr\u0000fr",
  value: { meaning: "sens de A" },
};

describe("keyedValue / keyedPending — réponse estampillée", () => {
  test("la clé courante rend sa valeur et n'est pas en attente", () => {
    expect(keyedValue(answerA, answerA.key, true)).toEqual({ meaning: "sens de A" });
    expect(keyedPending(answerA, answerA.key, true)).toBe(false);
  });

  test("une réponse d'une autre requête n'est jamais rendue (A sous B)", () => {
    expect(keyedValue(answerA, "autre requête", true)).toBeUndefined();
    expect(keyedPending(answerA, "autre requête", true)).toBe(true);
  });

  test("une réponse tardive de A ne peut pas écraser B", () => {
    // L'écran affiche B ; la réponse de A arrive après coup et est stockée
    // avec la clé A. La dérivation pour B reste vide et en attente.
    const lateA: KeyedAnswer<Entry | null> = answerA;
    expect(keyedValue(lateA, "B", true)).toBeUndefined();
    expect(keyedPending(lateA, "B", true)).toBe(true);
  });

  test("une réponse nulle (aucune fiche) est une vraie réponse, pas une attente", () => {
    const none: KeyedAnswer<Entry | null> = { key: "B", value: null };
    expect(keyedValue(none, "B", true)).toBeNull();
    expect(keyedPending(none, "B", true)).toBe(false);
  });

  test("désactivé (terme trop court) : ni valeur ni attente", () => {
    expect(keyedValue(answerA, answerA.key, false)).toBeUndefined();
    expect(keyedPending(answerA, answerA.key, false)).toBe(false);
  });

  test("aucune réponse encore reçue : attente", () => {
    expect(keyedValue(null, "B", true)).toBeUndefined();
    expect(keyedPending(null, "B", true)).toBe(true);
  });
});
