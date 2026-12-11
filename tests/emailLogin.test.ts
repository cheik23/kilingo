/**
 * P037.2 — CONNEXION EMAIL CLASSIQUE `/auth` : LA PREUVE AVANT LE COMPTE.
 *
 * Le parcours exercé est le VRAI parcours Convex :
 *   requestEmailCode (action) → createChallenge (mutation interne)
 *   signIn("email-otp", { email, code }) → authorize (ConvexCredentials)
 *   → verifyCode → resolveOwner → createAccount → finalizeEmailLogin
 *   → session créée par Convex Auth.
 *
 * L'envoi réseau est remplacé par un expéditeur de test en mémoire. Aucun
 * e-mail réel, aucune clé réelle, aucune donnée réelle. La clé JWT est une
 * paire jetable générée dans ce processus : elle sert uniquement à laisser
 * Convex Auth créer une session en mémoire.
 *
 * LIMITE : `convex-test` simule le runtime Convex. Le comportement d'un
 * déploiement réel (JWT, réseau, fournisseur d'e-mail) n'est pas exercé.
 */
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { generateKeyPairSync } from "node:crypto";
import { convexTest } from "convex-test";

import schema from "../src/convex/schema";
import { api } from "../src/convex/_generated/api";
import { internal } from "../src/convex/_generated/api";
import type { Id } from "../src/convex/_generated/dataModel";
import {
  EMAIL_CODE_TTL_MS,
  hashEmailCode,
  sameEmailCodeHash,
} from "../src/convex/auth/emailCode";
import { setOtpEmailSenderForTests } from "../src/convex/auth/sendOtpEmail";

process.env.GUEST_EMAIL_LINK_SECRET = "p037-2-test-secret-local-only";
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
  "emailLogin.ts": () => import("../src/convex/emailLogin"),
  "emailIdentity.ts": () => import("../src/convex/emailIdentity"),
  "accountClassification.ts": () => import("../src/convex/accountClassification"),
  "guestEmailLink.ts": () => import("../src/convex/guestEmailLink"),
  "users.ts": () => import("../src/convex/users"),
};

function makeApp() {
  return convexTest(schema, modules);
}
type App = ReturnType<typeof makeApp>;

const DAY = 86_400_000;
const NOW = Date.now();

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

async function request(t: App, email: string) {
  return await t.action(api.emailLogin.requestEmailCode, { email });
}

async function signIn(t: App, email: string, code: string) {
  return await t.action(api.auth.signIn, {
    provider: "email-otp",
    params: { email, code },
  });
}

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  return await promise.then(
    () => null,
    (error: unknown) => error,
  );
}

async function state(t: App) {
  return await t.run(async (ctx) => ({
    users: await ctx.db.query("users").collect(),
    accounts: await ctx.db.query("authAccounts").collect(),
    sessions: await ctx.db.query("authSessions").collect(),
    challenges: await ctx.db.query("emailLoginChallenges").collect(),
  }));
}

function codeError(error: unknown, code: string): boolean {
  return String(error).includes(code);
}

async function seedVerifiedOwner(t: App, email: string) {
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
      emailVerified: email,
    });
    return userId;
  });
}

async function seedUnverifiedReservation(t: App, email: string) {
  return await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      isAnonymous: true,
      accountType: "guest",
      displayName: "Réservation sans preuve",
    });
    await ctx.db.insert("authAccounts", {
      userId,
      provider: "anonymous",
      providerAccountId: `anon-${userId}`,
    });
    // Ligne créée par l'ANCIEN parcours à la demande de code, jamais
    // vérifiée : aucune preuve de propriété.
    await ctx.db.insert("authAccounts", {
      userId,
      provider: "email-otp",
      providerAccountId: email,
    });
    return userId;
  });
}

describe("demande de code : aucune identité avant la preuve", () => {
  test("le challenge est temporaire, haché, sans users ni authAccounts", async () => {
    const t = makeApp();
    const before = await state(t);
    const result = await request(t, "  Nouveau@Example.Test  ");
    expect(result.ok).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].email).toBe("nouveau@example.test");
    expect(sent[0].token).toMatch(/^[0-9]{6}$/);

    const after = await state(t);
    expect(after.users).toHaveLength(before.users.length);
    expect(after.accounts).toHaveLength(before.accounts.length);
    expect(after.sessions).toHaveLength(0);
    expect(after.challenges).toHaveLength(1);

    const challenge = after.challenges[0];
    expect(challenge.status).toBe("pending");
    expect(challenge.normalizedEmail).toBe("nouveau@example.test");
    expect(challenge.attempts).toBe(0);
    expect(challenge.expiresAt - challenge.createdAt).toBe(EMAIL_CODE_TTL_MS);
    expect(Object.keys(challenge)).not.toContain("code");
    expect(challenge.codeHash).not.toBe(sent[0].token);
    expect(
      sameEmailCodeHash(
        challenge.codeHash,
        hashEmailCode(
          process.env.GUEST_EMAIL_LINK_SECRET as string,
          challenge.codeSalt,
          challenge.normalizedEmail,
          sent[0].token,
        ),
      ),
    ).toBe(true);
    expect(
      sameEmailCodeHash(
        challenge.codeHash,
        hashEmailCode(
          "mauvais-secret",
          challenge.codeSalt,
          challenge.normalizedEmail,
          sent[0].token,
        ),
      ),
    ).toBe(false);
  });

  test("une deuxième demande immédiate est limitée, sans écriture de compte", async () => {
    const t = makeApp();
    await request(t, "limite@example.test");
    const error = await errorOf(request(t, "limite@example.test"));
    expect(codeError(error, "email_login_rate_limited")).toBe(true);
    const after = await state(t);
    expect(after.challenges).toHaveLength(1);
    expect(after.users).toHaveLength(0);
    expect(after.accounts).toHaveLength(0);
  });
});

describe("enregistrement du fournisseur : email-otp, pas credentials", () => {
  test("le nom générique « credentials » est refusé ; la liste publique contient email-otp", async () => {
    const t = makeApp();
    const error = await errorOf(
      t.action(api.auth.signIn, {
        provider: "credentials",
        params: { email: "generique@example.test", code: "000000" },
      }),
    );
    expect(error).not.toBeNull();
    const message = String(error);
    // `convexAuth` cherche dans les fournisseurs MATÉRIALISÉS. Le message
    // de la bibliothèque liste les identifiants réellement enregistrés :
    // « email-otp » et « anonymous », jamais « credentials ».
    expect(message).toContain("credentials");
    expect(message).toContain("email-otp");
    expect(message).toContain("anonymous");

    const after = await state(t);
    expect(after.users).toHaveLength(0);
    expect(after.accounts).toHaveLength(0);
    expect(after.sessions).toHaveLength(0);
  });
});

describe("adresse libre : le compte naît après le code", () => {
  test("inscription : un compte vérifié, une identité, une session", async () => {
    const t = makeApp();
    const email = "libre@example.test";
    await request(t, email);
    const result = await signIn(t, email, sent[0].token);
    expect(typeof result.tokens?.token).toBe("string");

    const after = await state(t);
    expect(after.users).toHaveLength(1);
    const user = after.users[0];
    expect(user.email).toBe(email);
    expect(user.emailVerificationTime).toBeGreaterThan(0);
    expect(user.isAnonymous).toBe(false);
    expect(user.accountType).toBe("email");

    const emailAccounts = after.accounts.filter(
      (account) => account.provider === "email-otp",
    );
    expect(emailAccounts).toHaveLength(1);
    expect(emailAccounts[0].userId).toBe(user._id);
    expect(emailAccounts[0].providerAccountId).toBe(email);
    expect(emailAccounts[0].emailVerified).toBe(email);

    expect(after.sessions).toHaveLength(1);
    expect(after.sessions[0].userId).toBe(user._id);
    expect(after.challenges.filter((row) => row.status === "consumed")).toHaveLength(1);
  });

  test("une seconde connexion retrouve le MÊME compte", async () => {
    const t = makeApp();
    const email = "retour@example.test";
    await request(t, email);
    await signIn(t, email, sent[0].token);
    const first = (await state(t)).users[0]._id;

    // Une nouvelle demande après la fenêtre d'une minute.
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query("emailLoginChallenges").collect()) {
        await ctx.db.patch(row._id, { createdAt: row.createdAt - 61_000 });
      }
    });
    await request(t, email);
    await signIn(t, email, sent[1].token);

    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.users[0]._id).toBe(first);
    expect(
      after.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
    expect(after.sessions.every((row) => row.userId === first)).toBe(true);
  });

  test("une demande abandonnée par A ne bloque pas le propriétaire B", async () => {
    const t = makeApp();
    const email = "abandon-proprietaire@example.test";
    const ownerId = await seedVerifiedOwner(t, email);
    // A demande un code pour l'adresse de B, puis abandonne : aucune
    // identité n'est créée et aucune réservation n'existe.
    await request(t, email);
    expect((await state(t)).users).toHaveLength(1);

    // B, le vrai propriétaire, demande ensuite son propre code.
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query("emailLoginChallenges").collect()) {
        await ctx.db.patch(row._id, { createdAt: row.createdAt - 61_000 });
      }
    });
    await request(t, email);
    await signIn(t, email, sent[1].token);

    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.users[0]._id).toBe(ownerId);
    expect(after.sessions).toHaveLength(1);
    expect(after.sessions[0].userId).toBe(ownerId);
  });

  test("un propriétaire déjà vérifié garde son compte et sa session", async () => {
    const t = makeApp();
    const email = "proprietaire@example.test";
    const ownerId = await seedVerifiedOwner(t, email);
    await request(t, email);
    await signIn(t, email, sent[0].token);

    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.users[0]._id).toBe(ownerId);
    expect(
      after.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
    expect(after.sessions).toHaveLength(1);
    expect(after.sessions[0].userId).toBe(ownerId);
  });
});

describe("anciennes réservations : libérées par la preuve, jamais attribuées", () => {
  test("A réserve sans preuve ; B prouve et obtient SON compte, pas celui de A", async () => {
    const t = makeApp();
    const email = "course@example.test";
    const aId = await seedUnverifiedReservation(t, email);

    // B, sans session, demande puis vérifie le code reçu dans SA boîte.
    await request(t, email);
    await signIn(t, email, sent[0].token);

    const after = await state(t);
    const owner = after.users.find((user) => user.email === email);
    expect(owner).toBeDefined();
    expect(owner?._id).not.toBe(aId);
    expect(owner?.emailVerificationTime).toBeGreaterThan(0);
    expect(after.users).toHaveLength(2); // A conservé son document
    expect(after.sessions).toHaveLength(1);
    expect(after.sessions[0].userId).toBe(owner?._id);

    const emailAccounts = after.accounts.filter(
      (account) => account.provider === "email-otp",
    );
    expect(emailAccounts).toHaveLength(1);
    expect(emailAccounts[0].userId).toBe(owner?._id);
    // A n'a plus AUCUNE identité e-mail : sa réservation sans preuve est
    // libérée, mais son compte et ses données ne sont pas supprimés.
    expect(
      emailAccounts.some((account) => account.userId === aId),
    ).toBe(false);
    const a = after.users.find((user) => user._id === aId);
    expect(a?.email).toBeUndefined();
    expect(a?.isAnonymous).toBe(true);
  });

  test("un users.email NON VÉRIFIÉ ne bloque pas le vrai propriétaire", async () => {
    const t = makeApp();
    const email = "historique@example.test";
    const aId = await t.run(async (ctx) =>
      ctx.db.insert("users", {
        email,
        isAnonymous: false,
        displayName: "Donnée historique sans preuve",
      }),
    );

    await request(t, email);
    await signIn(t, email, sent[0].token);

    const after = await state(t);
    const a = after.users.find((user) => user._id === aId);
    expect(a?.email).toBeUndefined();
    const owner = after.users.find((user) => user.email === email);
    expect(owner?._id).not.toBe(aId);
    expect(owner?.emailVerificationTime).toBeGreaterThan(0);
    expect(after.users.filter((user) => user.email === email)).toHaveLength(1);
    expect(after.sessions[0].userId).toBe(owner?._id);
  });

  test("une identité d'un autre fournisseur non prouvée bloque sans attribuer", async () => {
    const t = makeApp();
    const email = "externe@example.test";
    const otherId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        isAnonymous: false,
      });
      await ctx.db.insert("authAccounts", {
        userId,
        provider: "google",
        providerAccountId: email,
      });
      return userId;
    });

    await request(t, email);
    const error = await errorOf(signIn(t, email, sent[0].token));
    expect(codeError(error, "email_identity_ambiguous")).toBe(true);

    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.users[0]._id).toBe(otherId);
    expect(after.sessions).toHaveLength(0);
    expect(
      after.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(0);
  });
});

describe("erreurs et réutilisation du code", () => {
  test("un mauvais code ne crée rien et incrémente les tentatives", async () => {
    const t = makeApp();
    const email = "faux@example.test";
    await request(t, email);
    const wrong = sent[0].token === "000000" ? "111111" : "000000";
    const error = await errorOf(signIn(t, email, wrong));
    expect(codeError(error, "email_login_invalid_code")).toBe(true);
    const after = await state(t);
    expect(after.users).toHaveLength(0);
    expect(after.accounts).toHaveLength(0);
    expect(after.challenges[0].attempts).toBe(1);
    expect(after.challenges[0].status).toBe("pending");
  });

  test("cinq mauvais codes verrouillent le challenge ; le bon code ne sert plus", async () => {
    const t = makeApp();
    const email = "verrou@example.test";
    await request(t, email);
    const wrong = sent[0].token === "000000" ? "111111" : "000000";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const error = await errorOf(signIn(t, email, wrong));
      expect(codeError(error, "email_login_invalid_code")).toBe(true);
    }
    const locked = await state(t);
    expect(locked.challenges[0].attempts).toBe(5);
    expect(locked.challenges[0].status).toBe("locked");

    const error = await errorOf(signIn(t, email, sent[0].token));
    expect(codeError(error, "email_login_no_challenge")).toBe(true);
    expect((await state(t)).users).toHaveLength(0);
  });

  test("un code expiré ne crée rien", async () => {
    const t = makeApp();
    const email = "expire@example.test";
    await request(t, email);
    await t.run(async (ctx) => {
      const row = await ctx.db.query("emailLoginChallenges").first();
      await ctx.db.patch(row!._id, { expiresAt: Date.now() - 1 });
    });
    const error = await errorOf(signIn(t, email, sent[0].token));
    expect(codeError(error, "email_login_expired")).toBe(true);
    const after = await state(t);
    expect(after.users).toHaveLength(0);
    expect(after.challenges[0].status).toBe("expired");
  });

  test("un code déjà consommé ne sert jamais deux fois", async () => {
    const t = makeApp();
    const email = "rejoue@example.test";
    await request(t, email);
    await signIn(t, email, sent[0].token);
    const error = await errorOf(signIn(t, email, sent[0].token));
    expect(codeError(error, "email_login_no_challenge")).toBe(true);
    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.sessions).toHaveLength(1);
  });

  test("une double soumission réelle : un seul succès, un seul compte", async () => {
    const t = makeApp();
    const email = "double@example.test";
    await request(t, email);
    const results = await Promise.allSettled([
      signIn(t, email, sent[0].token),
      signIn(t, email, sent[0].token),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(
      after.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
    expect(after.sessions).toHaveLength(1);
  });
});

describe("sessions et reprise", () => {
  test("une session invitée ne se convertit pas par /auth", async () => {
    const t = makeApp();
    const email = "invite-interdit@example.test";
    const guestId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        isAnonymous: true,
        accountType: "guest",
      });
      await ctx.db.insert("authAccounts", {
        userId,
        provider: "anonymous",
        providerAccountId: `anon-${userId}`,
      });
      return userId;
    });
    const sessionId = await t.run(async (ctx) =>
      ctx.db.insert("authSessions", {
        userId: guestId,
        expirationTime: Date.now() + DAY,
      }),
    );
    await request(t, email);
    const error = await t
      .withIdentity({ subject: `${guestId}|${sessionId}` })
      .action(api.auth.signIn, {
        provider: "email-otp",
        params: { email, code: sent[0].token },
      })
      .then(
        () => null,
        (reason: unknown) => reason,
      );
    expect(codeError(error, "email_conversion_not_allowed")).toBe(true);

    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.users[0]._id).toBe(guestId);
    expect(after.users[0].email).toBeUndefined();
    expect(
      after.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(0);
    expect(after.sessions.filter((row) => row.userId === guestId)).toHaveLength(1);
  });

  test("échec APRÈS création d'identité : la reprise garde le même compte", async () => {
    const t = makeApp();
    const email = "reprise@example.test";
    // État équivalent à `createAccount` réussi mais finalisation non faite :
    // l'identité est vérifiée, le document est encore marqué invité.
    const partialId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        email,
        emailVerificationTime: NOW - 1_000,
        isAnonymous: true,
        accountType: "guest",
        displayName: "Reprise",
      });
      await ctx.db.insert("authAccounts", {
        userId,
        provider: "email-otp",
        providerAccountId: email,
        emailVerified: email,
      });
      return userId;
    });

    await request(t, email);
    await signIn(t, email, sent[0].token);

    const after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.users[0]._id).toBe(partialId);
    expect(after.users[0].isAnonymous).toBe(false);
    expect(after.users[0].accountType).toBe("email");
    expect(after.sessions[0].userId).toBe(partialId);
    expect(
      after.accounts.filter((account) => account.provider === "email-otp"),
    ).toHaveLength(1);
  });

  test("échec APRÈS preuve mais AVANT identité : aucun orphelin, reprise possible", async () => {
    const t = makeApp();
    const email = "interruption@example.test";
    await request(t, email);
    const challenge = await t.run(async (ctx) =>
      await ctx.db.query("emailLoginChallenges").first(),
    );
    // Simule l'interruption de l'action APRÈS consommation du code, avant
    // `createAccount` : la preuve est en base, aucune identité.
    const hash = hashEmailCode(
      process.env.GUEST_EMAIL_LINK_SECRET as string,
      challenge!.codeSalt,
      email,
      sent[0].token,
    );
    const verified = await t.mutation(internal.emailLogin.verifyCode, {
      email,
      codeHashes: [hash],
    });
    expect(verified.ok).toBe(true);

    let after = await state(t);
    expect(after.users).toHaveLength(0);
    expect(after.accounts).toHaveLength(0);
    expect(after.challenges[0].status).toBe("consumed");

    // Reprise : une nouvelle demande, un nouveau code, le compte naît une
    // seule fois. Aucun e-mail n'est bloqué durablement.
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query("emailLoginChallenges").collect()) {
        await ctx.db.patch(row._id, { createdAt: row.createdAt - 61_000 });
      }
    });
    await request(t, email);
    await signIn(t, email, sent[1].token);
    after = await state(t);
    expect(after.users).toHaveLength(1);
    expect(after.users[0].email).toBe(email);
    expect(after.accounts.filter((a) => a.provider === "email-otp")).toHaveLength(1);
    expect(after.sessions).toHaveLength(1);
  });
});

describe("fail-closed : plusieurs propriétaires", () => {
  test("deux comptes vérifiés pour la même adresse ne connectent personne", async () => {
    const t = makeApp();
    const email = "ambigu@example.test";
    await seedVerifiedOwner(t, email);
    await t.run(async (ctx) => {
      const second = await ctx.db.insert("users", {
        email,
        emailVerificationTime: NOW - DAY,
        isAnonymous: false,
        accountType: "email",
      });
      await ctx.db.insert("authAccounts", {
        userId: second,
        provider: "email-otp",
        providerAccountId: email,
        emailVerified: email,
      });
    });

    await request(t, email);
    const error = await errorOf(signIn(t, email, sent[0].token));
    expect(codeError(error, "email_identity_ambiguous")).toBe(true);
    const after = await state(t);
    expect(after.users).toHaveLength(2);
    expect(after.sessions).toHaveLength(0);
  });
});

describe("rétention des challenges", () => {
  test("une ligne d'une AUTRE adresse, plus vieille que la fenêtre, est élaguée", async () => {
    const t = makeApp();
    await t.run(async (ctx) => {
      await ctx.db.insert("emailLoginChallenges", {
        normalizedEmail: "usage-unique@example.test",
        codeHash: "a".repeat(64),
        codeSalt: "b".repeat(32),
        createdAt: NOW - 2 * 3_600_000,
        expiresAt: NOW - 2 * 3_600_000 + 600_000,
        attempts: 0,
        maxAttempts: 5,
        status: "consumed",
        consumedAt: NOW - 2 * 3_600_000 + 30_000,
      });
    });

    await request(t, "nouvelle@example.test");
    const rows = await t.run(async (ctx) =>
      await ctx.db.query("emailLoginChallenges").collect(),
    );
    expect(
      rows.some((row) => row.normalizedEmail === "usage-unique@example.test"),
    ).toBe(false);
    expect(
      rows.filter((row) => row.normalizedEmail === "nouvelle@example.test"),
    ).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });
});
