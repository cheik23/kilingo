/**
 * P037 — INVITATION APRÈS 7 JOURS ET ÉTAT PERSISTÉ.
 *
 * Deux niveaux :
 *  1. politique PURE (`src/lib/guestProtection.ts`) : jour 6 / jour 7,
 *     report de 7 jours, une seule invitation par jour, aucune invitation
 *     sur une surface d'apprentissage, après conversion ou pour un compte
 *     non invité ;
 *  2. fonctions Convex RÉELLES sur `convex-test` : statut, report,
 *     précontrôle d'adresse, persistance après rechargement.
 *
 * Aucun e-mail n'est envoyé, aucune donnée réelle n'est lue.
 */
import { describe, expect, test } from "bun:test";
import { convexTest } from "convex-test";

import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";
import {
  canOfferGuestProtection,
  GUEST_PROTECTION_DELAY_MS,
  GUEST_PROTECTION_REMINDER_MS,
  nextProtectionPromptAt,
  recordPromptShown,
} from "../src/lib/guestProtection";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "guestProtection.ts": () => import("../src/convex/guestProtection"),
  "emailIdentity.ts": () => import("../src/convex/emailIdentity"),
  "accountClassification.ts": () => import("../src/convex/accountClassification"),
  "users.ts": () => import("../src/convex/users"),
};

function makeApp() {
  return convexTest(schema, modules);
}
type App = ReturnType<typeof makeApp>;

const DAY = 86_400_000;
/**
 * Horloge DÉTERMINISTE, au milieu d'une journée UTC (15 juin 2026, 12:00).
 * `Date.now()` rendait le test « même jour » instable près de minuit UTC :
 * `NOW + 1 h` pouvait tomber le lendemain et autoriser une seconde
 * invitation. Aucune fonction métier n'est changée : seule l'horloge du
 * test est fixée.
 */
const NOW = Date.UTC(2026, 5, 15, 12, 0, 0);
const SAME_UTC_DAY_LATER = Date.UTC(2026, 5, 15, 23, 59, 59);
const NEXT_UTC_DAY = Date.UTC(2026, 5, 16, 0, 1, 0);

function base(overrides: Record<string, unknown> = {}) {
  return {
    now: NOW,
    accountCreatedAt: NOW - GUEST_PROTECTION_DELAY_MS - 1,
    isAnonymous: true,
    ...overrides,
  };
}

async function seedGuest(t: App, patch: Record<string, unknown> = {}) {
  return await t.run(async (ctx) =>
    ctx.db.insert("users", {
      isAnonymous: true,
      accountType: "guest",
      displayName: "Invitée",
      lastSeenAt: NOW - 2 * DAY,
      ...patch,
    }),
  );
}

describe("politique d'invitation (pure)", () => {
  test("jour 6 : masquée ; jour 7 : affichée", () => {
    expect(
      canOfferGuestProtection(
        base({ accountCreatedAt: NOW - GUEST_PROTECTION_DELAY_MS + DAY }),
      ),
    ).toBe(false);
    expect(
      canOfferGuestProtection(
        base({ accountCreatedAt: NOW - GUEST_PROTECTION_DELAY_MS }),
      ),
    ).toBe(true);
  });

  test("« Plus tard » : nouvelle invitation après 7 jours, pas avant", () => {
    const prompt = {
      firstShownAt: NOW - DAY,
      lastShownAt: NOW - DAY,
      nextPromptAt: nextProtectionPromptAt(NOW),
      shownCount: 1,
    };
    expect(
      canOfferGuestProtection(base({ prompt, now: NOW + 6 * DAY })),
    ).toBe(false);
    expect(
      canOfferGuestProtection(base({ prompt, now: NOW + 7 * DAY })),
    ).toBe(true);
  });

  test("plusieurs ouvertures le même jour : aucune répétition", () => {
    const prompt = {
      firstShownAt: NOW,
      lastShownAt: NOW,
      shownCount: 1,
    };
    // 13:00 UTC : même jour UTC, seconde invitation refusée.
    expect(canOfferGuestProtection(base({ prompt, now: NOW + 3_600_000 }))).toBe(
      false,
    );
    // 23:59:59 UTC : encore le même jour UTC, refus.
    expect(
      canOfferGuestProtection(base({ prompt, now: SAME_UTC_DAY_LATER })),
    ).toBe(false);
    // 00:01 UTC le lendemain : nouvelle invitation possible.
    expect(canOfferGuestProtection(base({ prompt, now: NEXT_UTC_DAY }))).toBe(
      true,
    );
  });

  test("une session d'apprentissage active n'est jamais interrompue", () => {
    expect(
      canOfferGuestProtection(base({ learningSurfaceActive: true })),
    ).toBe(false);
    expect(canOfferGuestProtection(base())).toBe(true);
  });

  test("un compte protégé, non invité ou artificiel n'est jamais invité", () => {
    for (const overrides of [
      { isAnonymous: false },
      { email: "membre@example.test" },
      { emailVerificationTime: NOW },
      { isDemo: true },
      { accountType: "demo" },
      { accountType: "test" },
      { accountType: "staff" },
      { accountType: "email" },
      { role: "admin" },
    ]) {
      expect(
        canOfferGuestProtection(base(overrides)),
        JSON.stringify(overrides),
      ).toBe(false);
    }
  });

  test("la date de création ne devient jamais une date d'activité", () => {
    // Aucun `lastSeenAt` n'entre dans la politique : un compte ancien mais
    // sans date d'activité fiable peut être invité sans devenir supprimable.
    const input = base();
    expect("lastSeenAt" in input).toBe(false);
    expect(canOfferGuestProtection(input)).toBe(true);
  });

  test("le report et le compteur sont enregistrés sans doublon", () => {
    const first = recordPromptShown(undefined, NOW);
    expect(first).toEqual({
      firstShownAt: NOW,
      lastShownAt: NOW,
      nextPromptAt: undefined,
      shownCount: 1,
    });
    const second = recordPromptShown(first, NOW + 2 * DAY);
    expect(second.firstShownAt).toBe(NOW);
    expect(second.lastShownAt).toBe(NOW + 2 * DAY);
    expect(second.shownCount).toBe(2);
    expect(GUEST_PROTECTION_REMINDER_MS).toBe(7 * DAY);
  });
});

describe("statut serveur et persistance", () => {
  test("sans session : aucun statut", async () => {
    const t = makeApp();
    expect(await t.query(api.guestProtection.status, {})).toBeNull();
  });

  test("un invité récent n'est pas encore invité", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    const status = await t
      .withIdentity({ subject: userId })
      .query(api.guestProtection.status, {});
    expect(status?.isGuest).toBe(true);
    expect(status?.protected).toBe(false);
    expect(status?.eligible).toBe(false);
    expect(status?.email).toBeNull();
  });

  test("un compte e-mail n'est plus invité et reste protégé", async () => {
    const t = makeApp();
    const userId = await t.run(async (ctx) =>
      ctx.db.insert("users", {
        isAnonymous: false,
        accountType: "email",
        email: "membre@example.test",
        emailVerificationTime: NOW,
      }),
    );
    const status = await t
      .withIdentity({ subject: userId })
      .query(api.guestProtection.status, {});
    expect(status?.isGuest).toBe(false);
    expect(status?.protected).toBe(true);
    expect(status?.eligible).toBe(false);
    expect(status?.email).toBe("membre@example.test");
  });

  test("« Plus tard » écrit une échéance à 7 jours, lisible après rechargement", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    const asGuest = t.withIdentity({ subject: userId });

    const before = Date.now();
    const result = await asGuest.mutation(
      api.guestProtection.postponePrompt,
      {},
    );
    expect(result.nextPromptAt).toBeGreaterThanOrEqual(
      before + GUEST_PROTECTION_REMINDER_MS,
    );
    expect(result.nextPromptAt).toBeLessThan(
      Date.now() + GUEST_PROTECTION_REMINDER_MS + 5_000,
    );

    // « Rechargement » : une nouvelle lecture relit la base.
    const status = await asGuest.query(api.guestProtection.status, {});
    expect(status?.nextPromptAt).toBe(result.nextPromptAt);
    expect(status?.eligible).toBe(false);

    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.guestProtectionPrompt?.nextPromptAt).toBe(
      result.nextPromptAt,
    );
    expect(stored?.guestProtectionPrompt?.shownCount).toBe(0);
  });

  test("un compte non invité ne peut pas reporter l'invitation", async () => {
    const t = makeApp();
    const userId = await t.run(async (ctx) =>
      ctx.db.insert("users", {
        isAnonymous: false,
        accountType: "email",
        email: "membre@example.test",
      }),
    );
    const error = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.postponePrompt, {})
      .then(() => null)
      .catch((err: unknown) => err);
    expect(String(error)).toMatch(/guest_protection_not_guest/);
  });

  test("l'affichage n'est pas enregistré pour un invité encore trop récent", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    const result = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.markPromptShown, {});
    expect(result.shown).toBe(false);
    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.guestProtectionPrompt).toBeUndefined();
  });
});

describe("précontrôle de l'adresse", () => {
  test("une adresse libre est acceptée et normalisée", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    const result = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.checkEmailProtection, {
        email: "  Libre@Example.Test ",
      });
    expect(result).toEqual({ ok: true, email: "libre@example.test" });
  });

  test("une adresse déjà utilisée est refusée sans toucher au compte", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        email: "pris@example.test",
        emailVerificationTime: NOW,
        isAnonymous: false,
        accountType: "email",
      });
    });
    const result = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.checkEmailProtection, {
        email: "pris@example.test",
      });
    expect(result).toEqual({ ok: false, reason: "email_already_registered" });
    const stored = await t.run(async (ctx) => await ctx.db.get(userId));
    expect(stored?.isAnonymous).toBe(true);
    expect(stored?.email).toBeUndefined();
  });

  test("une adresse liée à un autre compte d'authentification est refusée", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    await t.run(async (ctx) => {
      const other = await ctx.db.insert("users", { isAnonymous: false });
      await ctx.db.insert("authAccounts", {
        userId: other,
        provider: "email-otp",
        providerAccountId: "pris@example.test",
        emailVerified: "pris@example.test",
      });
    });
    const result = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.checkEmailProtection, {
        email: "pris@example.test",
      });
    expect(result).toEqual({ ok: false, reason: "email_already_registered" });
  });

  test("une réservation email-otp SANS preuve n'est pas opposée", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    await t.run(async (ctx) => {
      const other = await ctx.db.insert("users", { isAnonymous: true });
      await ctx.db.insert("authAccounts", {
        userId: other,
        provider: "email-otp",
        providerAccountId: "libre@example.test",
      });
    });
    const result = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.checkEmailProtection, {
        email: "libre@example.test",
      });
    // Aucune preuve : le précontrôle laisse l'invité demander le code. La
    // libération n'a lieu qu'APRÈS la preuve, dans le parcours réel.
    expect(result).toEqual({ ok: true, email: "libre@example.test" });
  });

  test("une adresse invalide est signalée sans erreur serveur brute", async () => {
    const t = makeApp();
    const userId = await seedGuest(t);
    const result = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.checkEmailProtection, {
        email: "pas-une-adresse",
      });
    expect(result).toEqual({ ok: false, reason: "invalid_email" });
  });

  test("un compte déjà e-mail ne peut pas relancer une conversion", async () => {
    const t = makeApp();
    const userId = await t.run(async (ctx) =>
      ctx.db.insert("users", {
        isAnonymous: false,
        accountType: "email",
        email: "membre@example.test",
        emailVerificationTime: NOW,
      }),
    );
    const error = await t
      .withIdentity({ subject: userId })
      .mutation(api.guestProtection.checkEmailProtection, {
        email: "autre@example.test",
      })
      .then(() => null)
      .catch((err: unknown) => err);
    expect(String(error)).toMatch(/guest_protection_not_guest/);
  });
});
