/**
 * PSEUDONYME — source de vérité unique et affichage public.
 *
 * Deux niveaux de preuve :
 *  1. règles pures (normalisation, longueur Unicode, priorité des champs) ;
 *  2. fonctions Convex RÉELLES exécutées dans `convex-test` : la mutation
 *     `users.updateDisplayName` écrit `displayName`, et le classement lit
 *     ce même champ — plus jamais `users.name`, absent chez les invités.
 *
 * Aucun déploiement n'est contacté (base en mémoire).
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";

import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import { isoWeekKey } from "../src/convex/leaderboard";
import {
  countDisplayNameCharacters,
  isValidDisplayName,
  normalizeDisplayName,
  publicDisplayName,
} from "../src/convex/userIdentity";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "leaderboard.ts": () => import("../src/convex/leaderboard"),
  "users.ts": () => import("../src/convex/users"),
};

function makeApp() {
  return convexTest(schema, modules);
}

describe("règles du pseudo", () => {
  test("normalise Unicode, espaces et bords", () => {
    expect(normalizeDisplayName("  Baba   Street  ")).toBe("Baba Street");
    expect(normalizeDisplayName("\tBaba\nStreet ")).toBe("Baba Street");
    // Forme décomposée (e + accent) → forme composée NFC.
    expect(normalizeDisplayName("Jose\u0301")).toBe("José");
  });

  test("compte les points de code, pas les unités UTF-16", () => {
    expect(countDisplayNameCharacters("Léa")).toBe(3);
    expect(countDisplayNameCharacters("👍🏽")).toBe(2);
    expect(isValidDisplayName("Léa")).toBe(true);
    expect(isValidDisplayName("👍🏽👍🏽")).toBe(false); // aucune lettre/chiffre
  });

  test("borne 3 à 20 caractères", () => {
    expect(isValidDisplayName("abc")).toBe(true);
    expect(isValidDisplayName("a".repeat(20))).toBe(true);
    expect(isValidDisplayName("a".repeat(21))).toBe(false);
    // La validation s'applique à une valeur DÉJÀ normalisée (voir la mutation).
    expect(isValidDisplayName(normalizeDisplayName("  ab  "))).toBe(false);
    expect(isValidDisplayName("")).toBe(false);
  });

  test("accepte les accents et les alphabets non latins", () => {
    for (const name of ["Baba Street", "Aïcha", "Zoé 92", "日本語", "Ελένη", "اماني"])
      expect(isValidDisplayName(name), name).toBe(true);
  });

  test("refuse les caractères de contrôle et les symboles seuls", () => {
    expect(isValidDisplayName("abc\u0000")).toBe(false);
    expect(isValidDisplayName("!!!")).toBe(false);
    expect(isValidDisplayName("   ")).toBe(false);
  });

  test("le pseudo passe AVANT le nom du fournisseur, jamais l'e-mail", () => {
    expect(publicDisplayName({ displayName: "Baba Street", name: "Compte" })).toBe(
      "Baba Street",
    );
    expect(publicDisplayName({ displayName: "  ", name: "Compte" })).toBe("Compte");
    expect(publicDisplayName({ name: "Compte" })).toBe("Compte");
    expect(publicDisplayName(null)).toBe("KILINGO");
    expect(publicDisplayName({})).toBe("KILINGO");
  });
});

describe("mutation réelle et classement", () => {
  test("le pseudo est enregistré normalisé côté serveur", async () => {
    const t = makeApp();
    const userId = await t.run(async (ctx) =>
      ctx.db.insert("users", { isAnonymous: true }),
    );

    const result = await t
      .withIdentity({ subject: userId })
      .mutation(api.users.updateDisplayName, { displayName: "  Baba   Street  " });
    expect(result).toEqual({ ok: true, displayName: "Baba Street" });

    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.displayName).toBe("Baba Street");
  });

  test("un pseudo hors bornes est refusé SANS écriture", async () => {
    const t = makeApp();
    const userId = await t.run(async (ctx) =>
      ctx.db.insert("users", { isAnonymous: true, displayName: "Baba Street" }),
    );
    const asUser = t.withIdentity({ subject: userId });

    for (const displayName of ["ab", "   ", "a".repeat(21), "!!!", "abc\u0000"]) {
      const error = await asUser
        .mutation(api.users.updateDisplayName, { displayName })
        .then(() => null)
        .catch((err: unknown) => err);
      expect(error, displayName).toBeInstanceOf(Error);
    }

    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.displayName).toBe("Baba Street");
  });

  test("un visiteur non connecté ne peut pas écrire de pseudo", async () => {
    const t = makeApp();
    const error = await t
      .mutation(api.users.updateDisplayName, { displayName: "Baba Street" })
      .then(() => null)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toMatch(/Not signed in/);
  });

  test("le classement affiche le pseudo d'un invité, pas « KILINGO »", async () => {
    const t = makeApp();
    const guestId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        isAnonymous: true,
        displayName: "Baba Street",
      });
      await ctx.db.insert("weeklyXp", {
        userId,
        weekKey: isoWeekKey(),
        xp: 120,
        updatedAt: Date.now(),
      });
      return userId;
    });

    const board = await t.query(api.leaderboard.getCurrentLeaderboard, {});
    const entry = board.entries.find((row) => row.userId === guestId);
    expect(entry?.name).toBe("Baba Street");
    expect(board.entries.some((row) => row.name === "KILINGO")).toBe(false);
  });

  test("sans pseudo, le nom de marque reste le repli — pas l'e-mail", async () => {
    const t = makeApp();
    await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        email: "personne@example.test",
      });
      await ctx.db.insert("weeklyXp", {
        userId,
        weekKey: isoWeekKey(),
        xp: 10,
        updatedAt: Date.now(),
      });
    });

    const board = await t.query(api.leaderboard.getCurrentLeaderboard, {});
    expect(board.entries.map((row) => row.name)).toEqual(["KILINGO"]);
  });
});
