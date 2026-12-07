/* Banc navigateur du MINUTEUR ATLAS (12 s de budget global).

   Le vrai écran Atlas est monté par la vraie application, sur la vraie
   Preview ; le WebSocket Convex réel transporte la demande. Seule la
   RÉPONSE de l'action est retenue puis délivrée à la demande, pour simuler
   un fournisseur lent sans fabriquer de protocole. L'horloge est contrôlée
   par Playwright (`page.clock`) : l'expiration à 12 s est déterministe.

   Sans bypass Vercel, tout est ignoré avant navigation : aucun faux succès. */

import { openGuest } from "../e2e-local/guestSession";
import { expect, test } from "./atlasTimerFixtures";
import { BYPASS_SECRET } from "./target";

test.skip(
  !BYPASS_SECRET,
  "Bypass Vercel absent : la Preview hébergée n'est pas navigable",
);

test.describe.configure({ mode: "serial" });

const TIMEOUT_TEXT = /Recherche interrompue après 12 s/;
const DYNAMIC = "atlas-dynamic";
const TIMEOUT = "atlas-timeout";

/** État réel du cycle de recherche dynamique, exposé par l'écran. */
async function expectDyn(
  page: import("@playwright/test").Page,
  status: string,
): Promise<void> {
  await expect(page.locator("[data-atlas-dyn]")).toHaveAttribute(
    "data-atlas-dyn",
    status,
    { timeout: 20_000 },
  );
}

async function openAtlas(
  page: import("@playwright/test").Page,
  nickname: string,
): Promise<void> {
  await openGuest(page, nickname);
  await page.goto("/app/atlas", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("textbox", { name: "Recherche" })).toBeVisible({
    timeout: 30_000,
  });
}

async function search(
  page: import("@playwright/test").Page,
  query: string,
): Promise<void> {
  const input = page.getByRole("textbox", { name: "Recherche" });
  await input.fill(query);
  await input.press("Enter");
}

/** Attend que la n-ième demande d'action soit partie (WebSocket réel). */
async function waitActions(
  kit: import("./atlasTimerFixtures").TimerKit,
  count: number,
): Promise<void> {
  await expect.poll(() => kit.actions.length, { timeout: 30_000 }).toBeGreaterThanOrEqual(count);
}

/** Attend qu'une réponse d'action soit retenue par la sonde. */
async function waitHeld(
  kit: import("./atlasTimerFixtures").TimerKit,
  count = 1,
): Promise<void> {
  await expect.poll(() => kit.held.length, { timeout: 60_000 }).toBeGreaterThanOrEqual(count);
}

test("réponse avant expiration : définition communautaire affichée, aucun message d'expiration", async ({
  page,
  kit,
}) => {
  test.setTimeout(180_000);
  await openAtlas(page, `Avant${Date.now().toString(36).slice(-4)}`);
  /* Gel de l'horloge : petite marge dans le futur, car `install()` laisse
     l'horloge avancer entre l'appel et `pauseAt` (sinon « fast-forward to the
     past » intermittent). */
  const frozen = Date.now() + 5_000;
  await page.clock.install();
  await page.clock.pauseAt(frozen);
  await search(page, "asdfghjkl");

  await waitActions(kit, 1);
  await waitHeld(kit, 1);
  await expect(page.getByText(/Recherche élargie pour «/)).toBeVisible();

  await page.clock.fastForward(5_000);
  kit.release();
  await page.clock.runFor(1);

  await expectDyn(page, "done");
  const dynamic = page.getByTestId(DYNAMIC).first();
  await expect(dynamic).toBeVisible({ timeout: 20_000 });
  await expect(dynamic).toContainText("Définition communautaire");
  await expect(page.getByText(TIMEOUT_TEXT)).toHaveCount(0);
});

test("expire à 12 s : message honnête, Réessayer, réponse ancienne ignorée", async ({
  page,
  kit,
}) => {
  test.setTimeout(180_000);
  await openAtlas(page, `Expire${Date.now().toString(36).slice(-4)}`);
  /* Gel de l'horloge : petite marge dans le futur, car `install()` laisse
     l'horloge avancer entre l'appel et `pauseAt` (sinon « fast-forward to the
     past » intermittent). */
  const frozen = Date.now() + 5_000;
  await page.clock.install();
  await page.clock.pauseAt(frozen);
  await search(page, "flabbergasted");

  await waitActions(kit, 1);
  await waitHeld(kit, 1);
  // État de recherche visible avant l'échéance.
  await expect(page.getByText(/Recherche élargie pour «/)).toBeVisible();

  // 11,9 s : le budget n'est pas épuisé.
  await page.clock.fastForward(11_900);
  await expect(page.getByText(TIMEOUT_TEXT)).toHaveCount(0);

  // 12,0 s : le minuteur de l'interface se déclenche exactement.
  await page.clock.fastForward(100);
  await expect(page.getByText(TIMEOUT_TEXT)).toBeVisible();
  const retry = page.getByRole("button", { name: "Réessayer" });
  await expect(retry).toBeVisible();

  // La réponse du premier appel arrive après coup : elle ne doit pas écraser
  // l'état d'expiration affiché.
  kit.releaseOne();
  await page.clock.runFor(1);
  await page.waitForTimeout(500);
  await expect(page.getByTestId(TIMEOUT)).toBeVisible();
  await expectDyn(page, "timeout");
  await expect(page.getByTestId(DYNAMIC)).toHaveCount(0);

  // « Réessayer » relance réellement une nouvelle demande.
  await retry.click();
  await waitActions(kit, 2);
  await expect(page.getByTestId(TIMEOUT)).toHaveCount(0);
  await expectDyn(page, "loading");
  await waitHeld(kit, 1);
  kit.release();
  await page.clock.runFor(1);
  await expectDyn(page, "done");
});

test("réponse juste avant la limite (11,9 s) : acceptée", async ({ page, kit }) => {
  test.setTimeout(180_000);
  await openAtlas(page, `Limite${Date.now().toString(36).slice(-4)}`);
  /* Gel de l'horloge : petite marge dans le futur, car `install()` laisse
     l'horloge avancer entre l'appel et `pauseAt` (sinon « fast-forward to the
     past » intermittent). */
  const frozen = Date.now() + 5_000;
  await page.clock.install();
  await page.clock.pauseAt(frozen);
  await search(page, "gyatt");

  await waitActions(kit, 1);
  await waitHeld(kit, 1);
  await page.clock.fastForward(11_900);
  kit.release();
  await page.clock.runFor(1);

  await expectDyn(page, "done");
  await expect(page.getByText(TIMEOUT_TEXT)).toHaveCount(0);
});

test("recherches successives : la réponse de l'ancienne requête n'écrase pas la nouvelle", async ({
  page,
  kit,
}) => {
  test.setTimeout(180_000);
  await openAtlas(page, `Suite${Date.now().toString(36).slice(-4)}`);
  /* Gel de l'horloge : petite marge dans le futur, car `install()` laisse
     l'horloge avancer entre l'appel et `pauseAt` (sinon « fast-forward to the
     past » intermittent). */
  const frozen = Date.now() + 5_000;
  await page.clock.install();
  await page.clock.pauseAt(frozen);

  await search(page, "flabbergasted");
  await waitActions(kit, 1);
  await waitHeld(kit, 1);

  await page.clock.fastForward(2_000);
  await search(page, "gyatt");
  await waitActions(kit, 2);

  // Ancienne réponse : ignorée, le composant a annulé son effet.
  kit.releaseOne();
  await page.clock.runFor(1);
  await page.waitForTimeout(500);
  await expect(page.getByTestId(DYNAMIC)).toHaveCount(0);
  await expectDyn(page, "loading");

  // Nouvelle réponse : affichée.
  kit.hold = false;
  kit.release();
  await page.clock.runFor(1);
  await expectDyn(page, "done");
});

test("quitter Atlas pendant une recherche : réponse tardive sans effet", async ({
  page,
  kit,
}) => {
  test.setTimeout(180_000);
  await openAtlas(page, `Quitte${Date.now().toString(36).slice(-4)}`);
  /* Gel de l'horloge : petite marge dans le futur, car `install()` laisse
     l'horloge avancer entre l'appel et `pauseAt` (sinon « fast-forward to the
     past » intermittent). */
  const frozen = Date.now() + 5_000;
  await page.clock.install();
  await page.clock.pauseAt(frozen);
  await search(page, "flabbergasted");
  await waitActions(kit, 1);
  await waitHeld(kit, 1);

  // Navigation interne (react-router) : Atlas est démonté, le WebSocket reste
  // ouvert. La trame tardive ne doit provoquer ni erreur ni état fantôme.
  await page.locator('a[href="/app"]').first().click();
  await expect(page).toHaveURL(/\/app(\/|$)/, { timeout: 30_000 });
  await page.waitForTimeout(500);
  kit.release();
  await page.clock.runFor(1);
  await page.waitForTimeout(500);

  expect(kit.pageErrors).toEqual([]);
  await expect(page.getByTestId(DYNAMIC)).toHaveCount(0);
  await expect(page.getByTestId(TIMEOUT)).toHaveCount(0);
  // Retour arrière : Atlas se remonte, sans état fantôme de la requête quittée.
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/atlas/, { timeout: 30_000 });
  await expect(page.getByRole("textbox", { name: "Recherche" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByTestId(TIMEOUT)).toHaveCount(0);
});

test("changement de langue pendant une recherche : ancienne réponse ignorée, nouvelle cible conservée", async ({
  page,
  kit,
}) => {
  test.setTimeout(180_000);
  await openAtlas(page, `Langue${Date.now().toString(36).slice(-4)}`);
  /* Gel de l'horloge : petite marge dans le futur, car `install()` laisse
     l'horloge avancer entre l'appel et `pauseAt` (sinon « fast-forward to the
     past » intermittent). */
  const frozen = Date.now() + 5_000;
  await page.clock.install();
  await page.clock.pauseAt(frozen);

  await search(page, "flabbergasted");
  await waitActions(kit, 1);
  await waitHeld(kit, 1);
  expect(kit.actions[0]).toContain('"targetLang":"fr"');

  // La langue cible est un vrai contrôle de l'écran Atlas.
  await page.getByRole("button", { name: "Traduire vers" }).click();
  await page.getByRole("button", { name: "English" }).last().click();

  await waitActions(kit, 2);
  expect(kit.actions[1]).toContain('"targetLang":"en"');

  // Ancienne réponse (fr) : ignorée.
  kit.releaseOne();
  await page.clock.runFor(1);
  await page.waitForTimeout(500);
  await expectDyn(page, "loading");
  await expect(page.getByTestId(DYNAMIC)).toHaveCount(0);

  kit.hold = false;
  kit.release();
  await page.clock.runFor(1);
  await expectDyn(page, "done");
});
