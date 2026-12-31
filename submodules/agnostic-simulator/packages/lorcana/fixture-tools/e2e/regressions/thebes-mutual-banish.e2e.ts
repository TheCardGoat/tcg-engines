import {
  buildRegressionFixturePath,
  expect,
  LorcanaSimulatorPom,
  test,
} from "../support/lorcana-test.js";

test("Thebes grants two lore when Negaduck and Helga banish each other", async ({
  page,
}, testInfo) => {
  const pom = new LorcanaSimulatorPom(page);
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  try {
    await pom.gotoPath(buildRegressionFixturePath("thebes-mutual-banish", { view: "playerOne" }));
    await page.getByLabel("Negaduck - Evil Doppelganger, cost 2", { exact: true }).click();
    await page.getByRole("menuitem", { name: "Challenge", exact: true }).click();
    await page.getByLabel("Helga Sinclair - Right-Hand Woman, cost 3", { exact: true }).click();
    await expect(
      page
        .getByRole("region", { name: "Play for Player One", exact: true })
        .getByLabel("Negaduck - Evil Doppelganger, cost 2", { exact: true }),
    ).toHaveCount(0);
    await expect(page.getByLabel("Lore: 2", { exact: true })).toBeVisible();
    await expect(pom.asBottomPlayer()).toHaveCardInZone({
      card: "Negaduck - Evil Doppelganger",
      zone: "discard",
    });
    // Both public discard zones are visible in the displayed player-one projection.
    await expect(pom.asBottomPlayer()).toHaveCardInZone({
      card: "Helga Sinclair - Right-Hand Woman",
      zone: "discard",
    });
    await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeEnabled();
    expect((await pom.getBoard()).bagEffects).toHaveLength(0);
    expect(consoleErrors).toEqual([]);
  } finally {
    const path = testInfo.outputPath("thebes-mutual-banish.png");
    await page.screenshot({ path });
    await testInfo.attach("thebes-mutual-banish", { path, contentType: "image/png" });
  }
});
