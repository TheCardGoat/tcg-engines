import {
  buildRegressionFixturePath,
  expect,
  LorcanaSimulatorPom,
  PLAYER_ONE,
  test,
} from "../support/lorcana-test.js";

for (const mobile of [false, true]) {
  test(`Dinner Bell draws after a deferred target choice (${mobile ? "mobile" : "desktop"})`, async ({
    page,
  }, testInfo) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const pom = new LorcanaSimulatorPom(page);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await pom.gotoPath(
        buildRegressionFixturePath("dinner-bell-deferred-choice", { view: "playerOne" }),
      );
      await page.getByLabel("Dinner Bell, cost 4", { exact: true }).click();
      await page.getByRole("menuitem", { name: /^YOU KNOW WHAT HAPPENS:/ }).click();
      await page.getByRole("button", { name: "Open target selector", exact: true }).click();
      await page
        .locator(".card-target-dialog")
        .getByRole("button", { name: "Toggle selection for Jetsam - Ursula’s Spy", exact: true })
        .click();
      // Wait for the visible result before inspecting the native board projection.
      await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeEnabled();
      await expect(pom.asBottomPlayer()).toHaveCardInZone({
        card: "Jetsam - Ursula’s Spy",
        zone: "discard",
      });
      await expect(pom.asBottomPlayer()).toHaveCardInZone({
        card: "Violet Parr - Learning New Powers",
        zone: "play",
      });
      await expect(pom.asBottomPlayer()).toHaveCardCountInZone({
        zone: "hand",
        player: PLAYER_ONE,
        count: 2,
      });
      expect(errors).toEqual([]);
    } finally {
      const path = testInfo.outputPath("dinner-bell.png");
      await page.screenshot({ path });
      await testInfo.attach("dinner-bell", { path, contentType: "image/png" });
    }
  });
}
