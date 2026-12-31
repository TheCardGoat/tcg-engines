import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });

test("ending the turn on the equipped board lets the opponent act", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/riftbound/simulator/tests/previews?fixture=scenes&scene=equipped-board");
  const revision = page.locator("[data-accepted-actions]");
  await expect(revision).toHaveText("Action 0", { timeout: 25_000 });
  await page.getByRole("button", { name: "End turn", exact: true }).click();
  // End turn is the first command. A later revision proves the bot also acted.
  await expect
    .poll(
      async () => {
        const label = await revision.textContent({ timeout: 1000 });
        return Number(label?.replace("Action ", ""));
      },
      { timeout: 20000 },
    )
    .toBeGreaterThan(1);
  await expect(page.getByRole("button", { name: "Pause bot" })).toBeVisible();
  expect(errors).toEqual([]);
});
