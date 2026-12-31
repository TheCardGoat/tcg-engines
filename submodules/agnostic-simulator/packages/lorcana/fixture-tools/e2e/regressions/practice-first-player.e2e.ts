import { expect, test } from "../support/lorcana-test.js";

for (const choice of ["You", "Opponent"]) {
  test(`practice accepts the first-player choice: ${choice}`, async ({ page }) => {
    await page.goto("/lorcana/simulator/sandbox/simulator/vs-ai");
    await page.getByRole("button", { name: "Start game", exact: true }).click();
    await page.getByRole("button", { name: choice, exact: true }).click();
    await expect(page.getByRole("button", { name: "Keep hand", exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: "Keep hand", exact: true }).click();
    await expect(page.getByRole("button", { name: "End turn", exact: true })).toBeEnabled({
      timeout: 15_000,
    });
    await expect(
      page.getByText("That move cannot be executed right now.", { exact: true }),
    ).toHaveCount(0);
  });
}
