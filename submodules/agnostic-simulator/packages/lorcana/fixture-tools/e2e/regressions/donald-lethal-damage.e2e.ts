import {
  buildRegressionFixturePath,
  expect,
  LorcanaSimulatorPom,
  test,
} from "../support/lorcana-test.js";

test("Donald offers two cards after Darkwing's damage banishes boosted Jiminy", async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  const pom = new LorcanaSimulatorPom(page);
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("requestfailed", (request) => failedRequests.push(request.url()));
  await pom.gotoPath(buildRegressionFixturePath("donald-lethal-damage", { view: "playerOne" }));
  await page.getByLabel("Darkwing Duck - Shadowy Superhero, cost 3", { exact: true }).click();
  await page.getByRole("menuitem", { name: "Play: 3 ink", exact: true }).click();
  const beforeDamage = await pom.getStatus("playerOne");
  await page.getByRole("button", { name: "Open target selector", exact: true }).press("Enter");
  await page
    .getByRole("button", {
      name: "Toggle selection for Jiminy Cricket - Ghost of Christmas Past",
      exact: true,
    })
    .press("Enter");
  await expect(
    page
      .getByRole("region", { name: "Play for Player Two", exact: true })
      .getByLabel("Jiminy Cricket - Ghost of Christmas Past, cost 3", { exact: true }),
  ).not.toBeVisible();
  await pom.waitForStateChange(beforeDamage.stateID, "playerOne");
  await expect(pom.asBottomPlayer()).toHaveCardInZone({
    card: "Jiminy Cricket - Ghost of Christmas Past",
    zone: "discard",
  });

  // Use the harness's rendered perspective controls to make the opponent's
  // actual choice, preserving the same game instead of reloading the fixture.
  await page.getByRole("button", { name: "Open simulator debug panel", exact: true }).click();
  await page.getByRole("combobox", { name: "View", exact: true }).selectOption("playerTwo");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const guidance = page.getByRole("region", { name: "Active player guidance", exact: true });
  await expect(guidance).toContainText("WELL WISHES");
  await guidance.getByRole("button", { name: "Accept effect", exact: true }).click();
  await expect(page.getByLabel("Hand cards: 2", { exact: true })).toBeVisible();
  const board = await pom.getBoard("playerTwo");
  expect(board.players.player_two?.handCount).toBe(2);
  expect(board.bagEffects).toHaveLength(0);
  expect(board.winner).toBeNull();
  expect(consoleErrors).toEqual([]);
  const screenshotPath = testInfo.outputPath("donald-lethal-damage.png");
  await page.screenshot({ path: screenshotPath });
  await testInfo.attach("donald-lethal-damage", { path: screenshotPath, contentType: "image/png" });
  await testInfo.attach("browser-diagnostics", {
    body: JSON.stringify({ consoleErrors, failedRequests }, null, 2),
    contentType: "application/json",
  });
});
