import { expect, test } from "@playwright/test";

test.describe("SubtitlePanel réel — pause et navigation", () => {
  test("pause dans un trou, reprise, précédent/suivant appellent onSeek", async ({
    page,
  }) => {
    await page.goto("/tests/subtitle-panel-harness.html");
    const original = page.getByTestId("shadow-active-original");

    await expect(original).toContainText("first");
    await page.getByTestId("subtitle-prev").click();
    expect(await page.evaluate(() => window.__lastSeek)).toBe(0);
    await expect(original).toContainText("first");

    await page.getByTestId("panel-gap").click();
    await page.getByTestId("panel-toggle").click();
    await expect(original).toHaveCount(0);

    await page.getByTestId("panel-toggle").click();
    await expect(original).toContainText("first");

    await page.getByTestId("subtitle-next").click();
    expect(await page.evaluate(() => window.__lastSeek)).toBe(10);
    await expect(original).toContainText("second");
  });
});
