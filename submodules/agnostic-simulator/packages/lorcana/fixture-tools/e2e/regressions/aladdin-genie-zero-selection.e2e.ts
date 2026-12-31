import {
  buildRegressionFixturePath,
  expect,
  LorcanaSimulatorPom,
  test,
} from "../support/lorcana-test.js";

for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
]) {
  test(`Aladdin & Genie draws one after deselecting every card (${viewport.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const pom = new LorcanaSimulatorPom(page);
    await pom.gotoPath(
      buildRegressionFixturePath("aladdin-genie-zero-selection", { view: "playerOne" }),
    );
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Aladdin & Genie - Mischievous Pals, cost 5", { exact: true }).click();
    await page.getByRole("menuitem", { name: "Play: 5 ink", exact: true }).click();
    await page.getByRole("button", { name: "Open target selector", exact: true }).click();
    const dialog = page.locator(".card-target-dialog");
    const cat = dialog.getByRole("button", {
      name: "Toggle selection for Cheshire Cat - Inexplicable",
      exact: true,
    });
    const eilonwy = dialog.getByRole("button", {
      name: "Toggle selection for Eilonwy - Princess of Llyr",
      exact: true,
    });
    await cat.click();
    await eilonwy.click();
    await expect(cat).toHaveAttribute("aria-pressed", "true");
    await expect(eilonwy).toHaveAttribute("aria-pressed", "true");
    await expect(dialog).toContainText("2 selected");
    await cat.click();
    await eilonwy.click();
    await expect(cat).toHaveAttribute("aria-pressed", "false");
    await expect(eilonwy).toHaveAttribute("aria-pressed", "false");
    await expect(dialog).toContainText("0 selected");
    await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeVisible();
    await expect(pom.asBottomPlayer()).toHaveCardInZone({
      card: "Minnie Mouse - Sweetheart Princess",
      zone: "hand",
    });
    await expect(pom.asBottomPlayer()).toHaveCardInZone({
      card: "Eilonwy - Princess of Llyr",
      zone: "hand",
    });
    await expect(pom.asBottomPlayer()).toHaveCardInZone({
      card: "Cheshire Cat - Inexplicable",
      zone: "hand",
    });
  });
}
