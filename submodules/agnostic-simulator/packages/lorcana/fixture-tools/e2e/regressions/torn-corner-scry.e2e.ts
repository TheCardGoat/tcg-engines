import {
  buildRegressionFixturePath,
  expect,
  LorcanaSimulatorPom,
  test,
} from "../support/lorcana-test.js";

test("offers Torn Corner's free play after Héctor puts it into discard", async ({
  page,
}, testInfo) => {
  const pom = new LorcanaSimulatorPom(page);
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  page.on("requestfailed", (request) => failedRequests.push(request.url()));
  await pom.gotoPath(buildRegressionFixturePath("torn-corner-scry", { view: "playerOne" }));
  await page.getByLabel("Héctor Rivera - Worldwide Sensation, cost 6", { exact: true }).click();
  await page.getByRole("menuitem", { name: "Quest for 2 lore", exact: true }).click();
  const scry = page.getByRole("region", { name: /^Héctor Rivera - Worldwide Sensation\. Tap/ });
  await scry.getByRole("button", { name: "Confirm", exact: true }).click();

  // The old scry resolver leaves Corner in discard and returns to normal play
  // without offering Mend the Photo. The replay has the same transition.
  await expect(
    page.getByRole("button", { name: "Preview The Torn Corner: Mend the Photo.", exact: true }),
  ).toBeVisible();
  const beforeAccept = await pom.getStatus("playerOne");
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await pom.waitForStateChange(beforeAccept.stateID, "playerOne");
  await expect(pom.asBottomPlayer()).toHaveCardInZone({ card: "The Torn Corner", zone: "play" });
  await expect(
    page
      .getByRole("region", { name: "Play for Player One", exact: true })
      .getByLabel("The Torn Corner, cost 3", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeEnabled();
  await expect.poll(async () => (await pom.getBoard()).bagEffects).toHaveLength(0);
  expect((await pom.getBoard()).winner).toBeNull();
  expect(consoleErrors).toEqual([]);
  const screenshotPath = testInfo.outputPath("torn-corner-scry.png");
  await page.screenshot({ path: screenshotPath });
  await testInfo.attach("torn-corner-scry", { path: screenshotPath, contentType: "image/png" });
  await testInfo.attach("browser-diagnostics", {
    body: JSON.stringify({ consoleErrors, failedRequests }, null, 2),
    contentType: "application/json",
  });
});
