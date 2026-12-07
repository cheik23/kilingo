/* Parcours INVITÉ sur la Preview hébergée — profil et persistance.
 *
 * Complète `test:e2e:preview` (qui exige un OTP) par un chemin qui n'a besoin
 * d'aucune boîte mail : session invitée réelle, édition du pseudo, reload.
 * Le fixture `net` interdit Production et n'envoie le bypass Vercel qu'à
 * l'origine Preview.
 */

import { openGuest } from "../e2e-local/guestSession";
import {
  expect,
  expectCleanNetwork,
  expectNoBrowserErrors,
  test,
} from "./fixtures";
import { BYPASS_SECRET } from "./target";

test.skip(
  !BYPASS_SECRET,
  "Bypass Vercel absent : la Preview hébergée n'est pas navigable",
);

test("Preview hébergée : invité, profil modifié et persistant", async ({
  page,
  net,
}) => {
  test.setTimeout(150_000);

  const original = `Prev${Date.now().toString(36).slice(-5)}`;
  await openGuest(page, original);

  await page.goto("/app/space?tab=profile", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Ton profil linguistique" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(original, { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Modifier le nom" }).click();
  const renamed = `PrevNom${Date.now().toString(36).slice(-4)}`;
  await page.locator("#profile-display-name").fill(renamed);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText(renamed, { exact: true }).first()).toBeVisible({
    timeout: 30_000,
  });

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(renamed, { exact: true }).first()).toBeVisible({
    timeout: 30_000,
  });

  await page.goto("/app/space", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Objectif 20 minutes" }).click();
  await expect(
    page.getByRole("img", { name: /Objectif : \d+ minutes sur 20/ }),
  ).toBeVisible({ timeout: 20_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("img", { name: /Objectif : \d+ minutes sur 20/ }),
  ).toBeVisible({ timeout: 30_000 });

  await page.goto("/app/settings", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Langue de traduction").selectOption("es");
  await expect(page.getByText("Préférences enregistrées ✓")).toBeVisible({
    timeout: 20_000,
  });
  const autoplay = page.getByLabel(/Lecture automatique/);
  const wasChecked = await autoplay.isChecked();
  await autoplay.click();
  /* La case est contrôlée par la requête serveur (`prefs.autoplay`), pas par un
     état local : attendre qu'elle bascule prouve que la mutation a fait son
     aller-retour avant le rechargement. Sans cette attente, le reload peut
     annuler la mutation en vol et le test échoue par course, pas par défaut. */
  await expect(autoplay).toBeChecked({ checked: !wasChecked, timeout: 20_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Langue de traduction")).toHaveValue("es", {
    timeout: 30_000,
  });
  await expect(page.getByLabel(/Lecture automatique/)).toBeChecked({
    checked: !wasChecked,
    timeout: 20_000,
  });

  expectCleanNetwork(net);
  expectNoBrowserErrors(net);
});

test("Preview hébergée : deux invités gardent des profils isolés", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(180_000);

  const headers = BYPASS_SECRET
    ? { "x-vercel-protection-bypass": BYPASS_SECRET }
    : {};
  const contextA = await browser.newContext({ baseURL, extraHTTPHeaders: headers });
  const contextB = await browser.newContext({ baseURL, extraHTTPHeaders: headers });
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  try {
    const nameA = `IsoA${Date.now().toString(36).slice(-4)}`;
    const nameB = `IsoB${Date.now().toString(36).slice(-4)}`;
    await openGuest(pageA, nameA);
    await openGuest(pageB, nameB);

    const profileA = `RenamedA${Date.now().toString(36).slice(-4)}`;
    await pageA.goto("/app/space?tab=profile", { waitUntil: "domcontentloaded" });
    await pageA.getByRole("button", { name: "Modifier le nom" }).click();
    await pageA.locator("#profile-display-name").fill(profileA);
    await pageA
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    await expect(pageA.getByText(profileA, { exact: true }).first()).toBeVisible({
      timeout: 30_000,
    });

    await pageB.goto("/app/space?tab=profile", { waitUntil: "domcontentloaded" });
    await expect(pageB.getByText(nameB, { exact: true }).first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(pageB.getByText(profileA, { exact: true })).toHaveCount(0);
  } finally {
    await contextA.close();
    await contextB.close();
  }
});
