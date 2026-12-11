/**
 * P037.1 — PROTECTION D'UN INVITÉ PAR CHALLENGE E-MAIL.
 *
 * Le parcours testé est celui du VRAI code Convex :
 *   requestEmailLink → createChallenge (mutation interne)
 *   signIn("email-otp", { guestLinkCode }) → authorize → verifyChallenge
 *   → createAccount (API Convex Auth) → finalizeLink → session finale.
 *
 * L'envoi réseau est remplacé par un expéditeur de test en mémoire
 * (`setOtpEmailSenderForTests`) : aucun e-mail réel, aucune clé réelle.
 * `GUEST_EMAIL_LINK_SECRET` est une valeur de test, posée uniquement dans
 * ce processus. Aucune donnée réelle n'est lue ni écrite.
 *
 * LIMITE : `convex-test` simule le runtime Convex. Le comportement d'un
 * déploiement réel (JWT, HTTP, fournisseur) n'est pas exercé ici. Les
 * garanties de concurrence reposent sur la sérialisation des mutations
 * Convex, pas sur un vrai réseau concurrent.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { generateKeyPairSync } from "node:crypto";
import { convexTest } from "convex-test";

import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";
import {
  CODE_TTL_MS,
  MAX_ATTEMPTS,
  hashEmailLinkCode,
  sameCodeHash,
} from "../src/convex/guestEmailLink";
import { setOtpEmailSenderForTests } from "../src/convex/auth/sendOtpEmail";

// Secrets de TEST uniquement. Ils ne quittent pas ce processus.
process.env.GUEST_EMAIL_LINK_SECRET = "p037-1-test-secret-local-only";
// `signIn` crée désormais la session finale dans `authorize` : le test a
// besoin d'une clé de signature jetable pour les jetons, comme un vrai
// déploiement. Aucune clé réelle, aucun accès réseau.
const testKey = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
process.env.JWT_PRIVATE_KEY = testKey.privateKey;
process.env.CONVEX_SITE_URL = "http://localhost:3000";

const modules = {
  "_generated/api.ts": () => import("../src/convex/_generated/api"),
  "auth.ts": () => import("../src/convex/auth"),
  "auth/emailOtp.ts": () => import("../src/convex/auth/emailOtp"),
  "auth/sendOtpEmail.ts": () => import("../src/convex/auth/sendOtpEmail"),
  "guestEmailLink.ts": () => import("../src/convex/guestEmailLink"),
  "guestProtection.ts": () => import("../src/convex/guestProtection"),
  "emailIdentity.ts": () => import("../src/convex/emailIdentity"),
  "emailLogin.ts": () => import("../src/convex/emailLogin"),
  "accountClassification.ts": () =>
    import("../src/convex/accountClassification"),
  "users.ts": () => import("../src/convex/users"),
};

function makeApp() {
  return convexTest(schema, modules);
}
type App = ReturnType<typeof makeApp>;

const DAY = 86_400_000;
const NOW = Date.now();
const EMAIL = "invite-p037@example.test";

type Sent = { email: string; token: string };
const sent: Sent[] = [];

beforeEach(() => {
  sent.length = 0;
  setOtpEmailSenderForTests(async (payload) => {
    sent.push({ email: payload.email, token: payload.token });
  });
});

afterAll(() => {
  setOtpEmailSenderForTests(null);
});

async function seedGuest(
  t: App,
  patch: Record<string, unknown> = {},
): Promise<Id<"users">> {
  return await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      isAnonymous: true,
      accountType: "guest",
      displayName: "Invitée P037",
      lastSeenAt: NOW - 2 * DAY,
      ...patch,
    });
    await ctx.db.insert("authAccounts", {
      userId,
      provider: "anonymous",
      providerAccountId: `anon-${userId}`,
    });
    await ctx.db.insert("userLanguages", {
      userId,
      language: "en",
      active: true,
      level: "A2",
      xp: 420,
      streak: 3,
    });
    await ctx.db.insert("userStats", {
      userId,
      totalXP: 420,
      level: 2,
      currentStreak: 3,
      longestStreak: 4,
      lastActiveAt: NOW - DAY,
      badges: [],
    });
    const slangId = await ctx.db.insert("slangExpressions", {
      language: "en",
      expression: "woke",
      meaning: "éveillé aux injustices",
      context: "débat",
      register: "casual",
      popularity: 60,
      region: "US",
    });
    await ctx.db.insert("slangFavorites", {
      userId,
      slangId,
      addedAt: NOW - DAY,
    });
    return userId;
  });
}

async function seedEmailOwner(
  t: App,
  email: string,
): Promise<Id<"users">> {
  return await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      email,
      emailVerificationTime: NOW - DAY,
      isAnonymous: false,
      accountType: "email",
      displayName: "Propriétaire",
    });
    await ctx.db.insert("authAccounts", {
      userId,
      provider: "email-otp",
      providerAccountId: email,
    });
    return userId;
  });
}

async function request(t: App, userId: Id<"users">, email = EMAIL) {
  return await t
    .withIdentity({ subject: userId })
    .action(api.guestEmailLink.requestEmailLink, { email });
}

async function verify(t: App, userId: Id<"users">, code: string) {
  // P037.2 : la vérification passe par `signIn`, donc par `authorize` du
  // `ConvexCredentials` `email-otp`. C'est le contexte documenté de
  // `createAccount`. L'identité de test porte un vrai ID de session : la
  // bibliothèque remplace cette session par la session finale du MÊME
  // compte.
  const sessionId = await t.run(async (ctx) =>
    ctx.db.insert("authSessions", {
      userId,
      expirationTime: Date.now() + DAY,
    }),
  );
  await t
    .withIdentity({ subject: `${userId}|${sessionId}` })
    .action(api.auth.signIn, {
      provider: "email-otp",
      params: { guestLinkCode: code },
    });
  const sessions = await t.run(async (ctx) =>
    await ctx.db.query("authSessions").collect(),
  );
  const session = sessions.find((row) => row.userId === userId);
  if (!session) {
    throw new Error("session finale absente");
  }
  return { userId: session.userId, alreadyLinked: false };
}

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  return await promise.then(
    () => null,
    (error: unknown) => error,
  );
}

async function dbState(t: App, userId: Id<"users">) {
  return await t.run(async (ctx) => ({
    user: await ctx.db.get(userId),
    users: await ctx.db.query("users").collect(),
    accounts: await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
      .collect(),
    challenges: await ctx.db.query("guestEmailLinkChallenges").collect(),
    languages: await ctx.db.query("userLanguages").collect(),
    stats: await ctx.db.query("userStats").collect(),
    favorites: await ctx.db.query("slangFavorites").collect(),
  }));
}

describe("demande de code : aucune identité créée", () => {
  test("le challenge est temporaire, haché, sans adresse ni authAccounts", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const before = await t.run(async (ctx) => ({
      accounts: (await ctx.db.query("authAccounts").collect()).length,
      users: (await ctx.db.query("users").collect()).length,
    }));

    const result = await request(t, guestId, "  Invite-P037@Example.Test  ");
    expect(result.ok).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].email).toBe(EMAIL);
    expect(sent[0].token).toMatch(/^[0-9]{6}$/);

    const state = await dbState(t, guestId);
    expect(state.users).toHaveLength(before.users);
    expect(
      await t.run(async (ctx) => (await ctx.db.query("authAccounts").collect()).length),
    ).toBe(before.accounts);
    expect(state.user?.email).toBeUndefined();
    expect(state.user?.emailVerificationTime).toBeUndefined();
    expect(state.user?.isAnonymous).toBe(true);
    expect(state.user?.accountType).toBe("guest");
    expect(state.accounts).toHaveLength(1);
    expect(state.accounts[0].provider).toBe("anonymous");

    const challenge = state.challenges[0];
    expect(challenge.status).toBe("pending");
    expect(challenge.attempts).toBe(0);
    expect(challenge.userId).toBe(guestId);
    expect(challenge.normalizedEmail).toBe(EMAIL);
    expect(challenge.codeHash).not.toBe(sent[0].token);
    expect(challenge.codeSalt).not.toBe(sent[0].token);
    expect(Object.keys(challenge)).not.toContain("code");
    expect(challenge.expiresAt - challenge.createdAt).toBe(CODE_TTL_MS);
    // L'empreinte dépend du secret serveur : sans lui, la valeur ne
    // correspond pas au même calcul. Aucun code en clair.
    expect(
      sameCodeHash(
        challenge.codeHash,
        hashEmailLinkCode(
          process.env.GUEST_EMAIL_LINK_SECRET as string,
          challenge.codeSalt,
          EMAIL,
          sent[0].token,
        ),
      ),
    ).toBe(true);
    expect(
      sameCodeHash(
        challenge.codeHash,
        hashEmailLinkCode("mauvais-secret", challenge.codeSalt, EMAIL, sent[0].token),
      ),
    ).toBe(false);
  });

  test("une deuxième demande immédiate est limitée et ne crée rien", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);

    const error = await errorOf(request(t, guestId, "autre@example.test"));
    expect(String(error)).toMatch(/guest_email_link_rate_limited/);
    const state = await dbState(t, guestId);
    expect(state.challenges).toHaveLength(1);
    expect(state.challenges[0].status).toBe("pending");
    expect(state.user?.email).toBeUndefined();
  });

  test("une liaison partielle du même compte peut être finalisée", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    // État d'une tentative interrompue APRÈS `createAccount` mais AVANT
    // `finalizeLink` : l'identité existe sur CE compte, `users.email` est
    // encore vide. L'adresse n'est pas réservée à un autre.
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: guestId,
        provider: "email-otp",
        providerAccountId: EMAIL,
        emailVerified: EMAIL,
      });
    });

    await request(t, guestId);
    const linked = await verify(t, guestId, sent[0].token);
    expect(linked.userId).toBe(guestId);

    const state = await dbState(t, guestId);
    expect(state.user?.email).toBe(EMAIL);
    expect(state.user?.isAnonymous).toBe(false);
    expect(state.user?.accountType).toBe("email");
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
  });

  test("une identité d'un autre fournisseur sur un autre compte réserve l'adresse", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    // Pas de `users.email` : seule la table d'authentification porte
    // l'adresse. Le précontrôle doit quand même la voir.
    const otherId = await t.run(async (ctx) =>
      ctx.db.insert("users", {
        isAnonymous: false,
        accountType: "email",
      }),
    );
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: otherId,
        provider: "google",
        providerAccountId: EMAIL,
      });
    });

    const error = await request(t, guestId).catch((reason: unknown) => reason);
    expect(error).toMatchObject({ data: "email_already_registered" });
    const challenges = await t.run(async (ctx) =>
      ctx.db.query("guestEmailLinkChallenges").collect(),
    );
    expect(challenges).toHaveLength(0);
  });

  test("une identité d'un autre fournisseur sur le même compte peut être complétée", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: guestId,
        provider: "google",
        providerAccountId: EMAIL,
      });
    });

    await request(t, guestId);
    const linked = await verify(t, guestId, sent[0].token);
    expect(linked.userId).toBe(guestId);

    const state = await dbState(t, guestId);
    expect(state.user?.email).toBe(EMAIL);
    expect(state.user?.isAnonymous).toBe(false);
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
  });

  test("une identité existante sans emailVerified reste finalisable", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    // Ligne héritée : l'identité existe sur CE compte, mais le champ
    // `emailVerified` n'a jamais été posé. Le challenge prouve l'adresse ;
    // la preuve applicative est `users.emailVerificationTime`.
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: guestId,
        provider: "email-otp",
        providerAccountId: EMAIL,
      });
    });

    await request(t, guestId);
    const linked = await verify(t, guestId, sent[0].token);
    expect(linked.userId).toBe(guestId);

    const state = await dbState(t, guestId);
    expect(state.user?._id).toBe(guestId);
    expect(state.user?.email).toBe(EMAIL);
    expect(state.user?.emailVerificationTime).toBeGreaterThan(0);
    expect(state.user?.isAnonymous).toBe(false);
    expect(state.user?.accountType).toBe("email");
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
  });

  test("un compte déjà converti ne peut plus demander de code", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t, {
      email: "deja@example.test",
      emailVerificationTime: NOW - DAY,
      isAnonymous: false,
      accountType: "email",
    });
    const error = await errorOf(request(t, guestId, "deja@example.test"));
    expect(String(error)).toMatch(/guest_protection_not_guest/);
    expect(sent).toHaveLength(0);
    expect(await t.run(async (ctx) => ctx.db.query("guestEmailLinkChallenges").collect())).toHaveLength(0);
  });
});

describe("abandon, expiration et propriétaire", () => {
  test("un challenge abandonné laisse B utiliser son adresse", async () => {
    const t = makeApp();
    const guestA = await seedGuest(t);
    const guestB = await seedGuest(t, { displayName: "Invitée B" });

    await request(t, guestA);
    const tokenA = sent[0].token;
    // A abandonne : aucun code saisi, aucune identité créée.
    const afterRequest = await dbState(t, guestA);
    expect(afterRequest.accounts).toHaveLength(1);
    expect(afterRequest.user?.email).toBeUndefined();

    // B peut demander la même adresse : elle n'est pas réservée.
    await request(t, guestB);
    expect(sent).toHaveLength(2);
    const tokenB = sent[1].token;
    const linkedB = await verify(t, guestB, tokenB);
    expect(linkedB.userId).toBe(guestB);

    const stateB = await dbState(t, guestB);
    expect(stateB.user?.email).toBe(EMAIL);
    expect(stateB.user?.accountType).toBe("email");
    expect(
      stateB.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);

    // A ne peut pas obtenir l'identité de B.
    const error = await errorOf(verify(t, guestA, tokenA));
    expect(String(error)).toMatch(/email_already_registered/);
    const stateA = await dbState(t, guestA);
    expect(stateA.user?.email).toBeUndefined();
    expect(stateA.user?.isAnonymous).toBe(true);
    expect(
      stateA.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(0);
  });

  test("un code expiré ne crée aucune identité", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);
    await t.run(async (ctx) => {
      const challenge = await ctx.db.query("guestEmailLinkChallenges").first();
      await ctx.db.patch(challenge!._id, { expiresAt: Date.now() - 1 });
    });

    const error = await errorOf(verify(t, guestId, sent[0].token));
    expect(String(error)).toMatch(/guest_email_link_expired/);
    const state = await dbState(t, guestId);
    expect(state.challenges[0].status).toBe("expired");
    expect(state.user?.email).toBeUndefined();
    expect(state.accounts).toHaveLength(1);
  });

  test("un propriétaire déjà inscrit n'est jamais bloqué ni redirigé", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const ownerId = await seedEmailOwner(t, EMAIL);

    const error = await errorOf(request(t, guestId));
    expect(String(error)).toMatch(/email_already_registered/);
    expect(sent).toHaveLength(0);
    expect(
      await t.run(async (ctx) =>
        ctx.db.query("guestEmailLinkChallenges").collect(),
      ),
    ).toHaveLength(0);

    const state = await dbState(t, guestId);
    expect(state.user?.email).toBeUndefined();
    expect(state.user?.isAnonymous).toBe(true);
    const owner = await t.run(async (ctx) => await ctx.db.get(ownerId));
    expect(owner?.email).toBe(EMAIL);
  });

  test("une réservation NON VÉRIFIÉE existante est ignorée par la demande puis libérée", async () => {
    const t = makeApp();
    const guestB = await seedGuest(t);
    // A détient une ligne `email-otp` sans preuve AVANT la demande de B :
    // c'est l'état que produisait l'ancien fournisseur Email. Elle ne
    // donne aucun droit et ne doit pas bloquer B.
    const aId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        isAnonymous: true,
        accountType: "guest",
        displayName: "Réservation A",
      });
      await ctx.db.insert("authAccounts", {
        userId,
        provider: "anonymous",
        providerAccountId: `anon-${userId}`,
      });
      await ctx.db.insert("authAccounts", {
        userId,
        provider: "email-otp",
        providerAccountId: EMAIL,
      });
      return userId;
    });

    // La demande réussit malgré la réservation : elle n'est pas une preuve.
    await request(t, guestB);
    expect(sent).toHaveLength(1);

    const linked = await verify(t, guestB, sent[0].token);
    expect(linked.userId).toBe(guestB);

    const stateB = await dbState(t, guestB);
    expect(stateB.user?.email).toBe(EMAIL);
    expect(stateB.user?.emailVerificationTime).toBeGreaterThan(0);
    expect(
      stateB.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);

    const accounts = await t.run(async (ctx) =>
      await ctx.db.query("authAccounts").collect(),
    );
    const emailAccounts = accounts.filter(
      (account) => account.provider === "email-otp",
    );
    expect(emailAccounts).toHaveLength(1);
    expect(emailAccounts[0].userId).toBe(guestB);

    const a = await t.run(async (ctx) => await ctx.db.get(aId));
    expect(a?.email).toBeUndefined();
    expect(a?.isAnonymous).toBe(true);
  });

  test("une adresse attachée ailleurs entre demande et vérification est refusée", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);
    // Simule la course : un autre compte obtient l'identité après la
    // demande. `createAccount` ne doit jamais rattacher l'adresse à A.
    await seedEmailOwner(t, EMAIL);

    const error = await errorOf(verify(t, guestId, sent[0].token));
    expect(String(error)).toMatch(/email_already_registered/);
    const state = await dbState(t, guestId);
    expect(state.challenges[0].status).toBe("superseded");
    expect(state.challenges[0].consumedAt).toBeUndefined();
    expect(state.user?.email).toBeUndefined();
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(0);
  });
});

describe("code : erreurs, tentatives et réutilisation", () => {
  test("un mauvais code ne consomme pas le challenge", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);
    const wrong = sent[0].token === "000000" ? "111111" : "000000";

    const error = await errorOf(verify(t, guestId, wrong));
    expect(String(error)).toMatch(/guest_email_link_invalid_code/);
    const state = await dbState(t, guestId);
    expect(state.challenges[0].status).toBe("pending");
    expect(state.challenges[0].attempts).toBe(1);
    expect(state.user?.email).toBeUndefined();
    expect(state.accounts).toHaveLength(1);
  });

  test("cinq mauvais codes verrouillent le challenge", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);
    const wrong = sent[0].token === "000000" ? "111111" : "000000";
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const error = await errorOf(verify(t, guestId, wrong));
      expect(String(error)).toMatch(/guest_email_link_invalid_code/);
    }
    const state = await dbState(t, guestId);
    expect(state.challenges[0].attempts).toBe(MAX_ATTEMPTS);
    expect(state.challenges[0].status).toBe("locked");

    // Même le bon code ne peut plus servir.
    const after = await errorOf(verify(t, guestId, sent[0].token));
    expect(String(after)).toMatch(/guest_email_link_no_challenge|guest_email_link_locked/);
    expect((await dbState(t, guestId)).user?.email).toBeUndefined();
  });

  test("un code déjà consommé est idempotent et ne duplique rien", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);
    const first = await verify(t, guestId, sent[0].token);
    expect(first.userId).toBe(guestId);

    const second = await verify(t, guestId, sent[0].token);
    expect(second.userId).toBe(guestId);

    const state = await dbState(t, guestId);
    expect(state.users).toHaveLength(1);
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
    expect(state.challenges.filter((row) => row.status === "consumed")).toHaveLength(1);
  });

  test("une double soumission réelle ne crée qu'un compte et une identité", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);

    const results = await Promise.allSettled([
      verify(t, guestId, sent[0].token),
      verify(t, guestId, sent[0].token),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);

    const state = await dbState(t, guestId);
    expect(state.users).toHaveLength(1);
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
    expect(state.challenges.filter((row) => row.status === "consumed")).toHaveLength(1);
  });

  test("une session perdue ne peut pas vérifier ; la session retrouvée réussit", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);

    const signedOut = await errorOf(
      t.action(api.auth.signIn, {
        provider: "email-otp",
        params: { guestLinkCode: sent[0].token },
      }),
    );
    expect(String(signedOut)).toMatch(/guest_protection_signed_out/);
    const pending = await dbState(t, guestId);
    expect(pending.challenges[0].status).toBe("pending");
    expect(pending.user?.email).toBeUndefined();

    const linked = await verify(t, guestId, sent[0].token);
    expect(linked.userId).toBe(guestId);
    expect((await dbState(t, guestId)).user?.email).toBe(EMAIL);
  });
});

describe("reprise après interruption", () => {
  test("identité créée mais NON finalisée : le même code reprend le même compte", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);
    // État équivalent à `createAccount` réussi, `finalizeLink` jamais
    // exécuté : l'identité vérifiée existe sur le compte, le challenge est
    // encore `verifying`, `users.email` est vide.
    await t.run(async (ctx) => {
      await ctx.db.insert("authAccounts", {
        userId: guestId,
        provider: "email-otp",
        providerAccountId: EMAIL,
        emailVerified: EMAIL,
      });
      const challenge = await ctx.db
        .query("guestEmailLinkChallenges")
        .first();
      await ctx.db.patch(challenge!._id, {
        status: "verifying",
        attempts: 1,
      });
    });

    const linked = await verify(t, guestId, sent[0].token);
    expect(linked.userId).toBe(guestId);

    const state = await dbState(t, guestId);
    expect(state.user?._id).toBe(guestId);
    expect(state.user?.email).toBe(EMAIL);
    expect(state.user?.emailVerificationTime).toBeGreaterThan(0);
    expect(state.user?.isAnonymous).toBe(false);
    expect(state.challenges[0].status).toBe("consumed");
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
    const sessions = await t.run(async (ctx) =>
      await ctx.db.query("authSessions").collect(),
    );
    expect(sessions).toHaveLength(1);
    expect(sessions[0].userId).toBe(guestId);
  });

  test("preuve faite, aucune identité : le MÊME code reprend sans doublon", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    await request(t, guestId);
    // État équivalent à un échec transitoire de `createAccount` : le code
    // est prouvé, le challenge est `verifying`, aucune identité n'existe.
    await t.run(async (ctx) => {
      const challenge = await ctx.db
        .query("guestEmailLinkChallenges")
        .first();
      await ctx.db.patch(challenge!._id, {
        status: "verifying",
        attempts: 1,
      });
    });

    const linked = await verify(t, guestId, sent[0].token);
    expect(linked.userId).toBe(guestId);

    const state = await dbState(t, guestId);
    expect(state.user?._id).toBe(guestId);
    expect(state.user?.email).toBe(EMAIL);
    expect(state.challenges[0].status).toBe("consumed");
    expect(
      state.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
  });
});

describe("deux invités, une seule adresse", () => {
  test("un seul rattachement réussit ; le perdant reste invité", async () => {
    const t = makeApp();
    const guestA = await seedGuest(t);
    const guestB = await seedGuest(t, { displayName: "Invitée B" });
    await request(t, guestA);
    await request(t, guestB);
    const tokenA = sent[0].token;
    const tokenB = sent[1].token;

    const results = await Promise.allSettled([
      verify(t, guestA, tokenA),
      verify(t, guestB, tokenB),
    ]);
    const fulfilled = results.filter(
      (result): result is PromiseFulfilledResult<{ userId: Id<"users"> }> =>
        result.status === "fulfilled",
    );
    expect(fulfilled).toHaveLength(1);
    const winner = fulfilled[0].value.userId;
    expect([guestA, guestB]).toContain(winner);

    const accounts = await t.run(async (ctx) =>
      (await ctx.db.query("authAccounts").collect()).filter(
        (account) => account.provider === "email-otp",
      ),
    );
    expect(accounts).toHaveLength(1);
    expect(accounts[0].userId).toBe(winner);

    const users = await t.run(async (ctx) => await ctx.db.query("users").collect());
    expect(users.filter((user) => user.email === EMAIL)).toHaveLength(1);
    const loser = winner === guestA ? guestB : guestA;
    const loserUser = await t.run(async (ctx) => await ctx.db.get(loser));
    expect(loserUser?.email).toBeUndefined();
    expect(loserUser?.isAnonymous).toBe(true);
  });
});

describe("compte et données conservés", () => {
  test("même userId, mêmes données, session finale sur le bon compte", async () => {
    const t = makeApp();
    const guestId = await seedGuest(t);
    const friendId = await t.run(async (ctx) => {
      const friend = await ctx.db.insert("users", { isAnonymous: false });
      await ctx.db.insert("referrals", {
        referrerId: guestId,
        referredId: friend,
        createdAt: NOW - DAY,
        rewarded: false,
      });
      return friend;
    });
    // Table réellement référencée par `users._id` et par un fichier.
    const storageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob([new Uint8Array([7, 8, 9])])),
    );
    await t.run(async (ctx) => {
      await ctx.db.insert("userMedia", {
        userId: guestId,
        language: "en",
        title: "audio conservé",
        sourceName: "upload",
        mediaType: "audio",
        storageId,
        status: "completed",
      });
    });

    await request(t, guestId);
    const linked = await verify(t, guestId, sent[0].token);
    expect(linked.userId).toBe(guestId);

    const state = await dbState(t, guestId);
    // L'invité + le filleul : la conversion ne crée AUCUN troisième compte.
    expect(state.users).toHaveLength(2);
    expect(state.users.filter((user) => user.email === EMAIL)).toHaveLength(1);
    expect(state.user?._id).toBe(guestId);
    expect(state.user?.email).toBe(EMAIL);
    expect(state.user?.emailVerificationTime).toBeGreaterThan(0);
    expect(state.user?.isAnonymous).toBe(false);
    expect(state.user?.accountType).toBe("email");
    expect(state.user?.guestProtectionPrompt).toBeUndefined();
    expect(state.languages[0].userId).toBe(guestId);
    expect(state.languages[0].xp).toBe(420);
    expect(state.stats[0].userId).toBe(guestId);
    expect(state.favorites[0].userId).toBe(guestId);

    const emailAccount = state.accounts.find(
      (account) => account.provider === "email-otp",
    );
    expect(emailAccount?.userId).toBe(guestId);
    expect(emailAccount?.providerAccountId).toBe(EMAIL);
    expect(emailAccount?.emailVerified).toBe(EMAIL);

    // La session finale créée par Convex Auth porte le MÊME `userId`.
    const sessions = await t.run(async (ctx) =>
      await ctx.db.query("authSessions").collect(),
    );
    expect(sessions.filter((row) => row.userId === guestId)).toHaveLength(1);
    expect(sessions.every((row) => row.userId === guestId)).toBe(true);

    const sessionUser = await t
      .withIdentity({ subject: guestId })
      .query(api.users.currentUser, {});
    expect(sessionUser?._id).toBe(guestId);
    expect(sessionUser?.email).toBe(EMAIL);

    const references = await t.run(async (ctx) => ({
      referrals: await ctx.db.query("referrals").collect(),
      media: await ctx.db.query("userMedia").collect(),
    }));
    expect(references.referrals).toHaveLength(1);
    expect(references.referrals[0].referrerId).toBe(guestId);
    expect(references.referrals[0].referredId).toBe(friendId);
    expect(references.media).toHaveLength(1);
    expect(references.media[0].userId).toBe(guestId);
    expect(references.media[0].title).toBe("audio conservé");
    expect(await t.run(async (ctx) => (await ctx.storage.get(storageId)) !== null)).toBe(true);
  });
});
