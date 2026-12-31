import type { Page, TestInfo, Locator } from "@playwright/test";
import {
  buildRegressionFixturePath,
  expect,
  LorcanaSimulatorPom,
  test,
} from "../support/lorcana-test.js";

// Inactive views intentionally lag in this harness. Wait for the acting client
// to advance and finish its authoritative command acknowledgement.
async function commitClick(page: Page, control: Locator) {
  const pom = new LorcanaSimulatorPom(page);
  const before = await pom.getStatus("playerOne");
  await control.click();
  await pom.waitForStateChange(before.stateID, "playerOne");
  await expect.poll(async () => (await pom.getStatus("playerOne")).isMovePending).toBe(false);
}

async function reveal(page: Page, fixture: string) {
  const pom = new LorcanaSimulatorPom(page);
  await pom.gotoPath(buildRegressionFixturePath(fixture, { view: "playerOne" }));
  await page
    .getByRole("button", { name: "Dash Parr - Super Fast, cost 5", exact: true })
    .first()
    .click();
  await commitClick(page, page.getByRole("menuitem", { name: "Quest for 1 lore", exact: true }));
  await commitClick(page, page.getByRole("button", { name: "Accept effect", exact: true }));
  await commitClick(
    page,
    page.getByRole("button", { name: "Play the revealed card", exact: true }),
  );
  return pom;
}
async function capture(page: Page, info: TestInfo, name: string) {
  await info.attach(name, {
    body: await page.screenshot({ path: info.outputPath(`${name}.png`) }),
    contentType: "image/png",
  });
}
for (const viewport of [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test.describe(viewport.name, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });
    test("chooses Shift and a ready base, paying three ink", async ({ page }, info) => {
      const pom = await reveal(page, "dash-payment-shift");
      await expect(page.getByRole("button", { name: "Pay ink", exact: true })).toBeVisible();
      const shift = page.getByRole("button", { name: "Shift", exact: true });
      await expect(shift).toBeVisible();
      await capture(page, info, "payment-methods");
      await commitClick(page, shift);
      await expect(
        page.getByText("Choose the card to Shift onto.", { exact: false }),
      ).toBeVisible();
      if (viewport.name === "mobile") {
        await page.getByRole("button", { name: "Open target selector", exact: true }).click();
        await commitClick(
          page,
          page.locator(".card-target-dialog").getByRole("button", {
            name: "Toggle selection for Dash Parr - Dodgeball Dynamo",
            exact: true,
          }),
        );
      } else {
        await commitClick(
          page,
          page
            .getByRole("button", { name: "Dash Parr - Dodgeball Dynamo, cost 1", exact: true })
            .first(),
        );
      }
      await expect(
        viewport.name === "mobile"
          ? page.getByText("2/5", { exact: true })
          : page.getByLabel("Available ink: 2 of 5", { exact: true }),
      ).toBeVisible();
      if (viewport.name === "desktop")
        await expect(page.getByLabel("Deck cards: 0", { exact: true })).toBeVisible();
      await expect
        .poll(async () => (await pom.getStatus("playerOne")).zoneCounts.player_one.deck)
        .toBe(0);
      await expect
        .poll(async () => (await pom.getBoard("playerOne")).pendingEffects.length)
        .toBe(0);
      await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeEnabled();
      await capture(page, info, "shift-paid");
    });
    test("chooses held ink-drop funding", async ({ page }, info) => {
      const pom = await reveal(page, "dash-payment-funding");
      await expect(page.getByRole("button", { name: "Pay 1 ink", exact: true })).toBeVisible();
      const drops = page.getByRole("button", { name: "Pay 1 ink drop", exact: true });
      await expect(drops).toBeVisible();
      await capture(page, info, "funding-options");
      await commitClick(page, drops);
      await expect(
        viewport.name === "mobile"
          ? page.getByText("1/1", { exact: true })
          : page.getByLabel("Available ink: 1 of 1", { exact: true }),
      ).toBeVisible();
      if (viewport.name === "desktop")
        await expect(page.getByLabel("Deck cards: 0", { exact: true })).toBeVisible();
      await expect
        .poll(async () => (await pom.getStatus("playerOne")).zoneCounts.player_one.deck)
        .toBe(0);
      await expect
        .poll(async () => (await pom.getBoard("playerOne")).pendingEffects.length)
        .toBe(0);
      await expect(
        page.getByRole("button", { name: "Dash Parr - Dodgeball Dynamo, cost 1", exact: true }),
      ).toBeVisible();
      await capture(page, info, "drop-paid");
    });
    test("chooses exerted Bodyguard entry", async ({ page }, info) => {
      const pom = await reveal(page, "dash-payment-bodyguard");
      const dialog = page.locator(".card-target-dialog");
      await expect(dialog).toBeVisible();
      await dialog
        .getByRole("button", { name: "Toggle selection for Simba - Protective Cub", exact: true })
        .click();
      await capture(page, info, "entry-choice");
      await commitClick(page, dialog.getByRole("button", { name: "Play Exerted", exact: true }));
      await expect(dialog).toBeHidden();
      await expect(
        viewport.name === "mobile"
          ? page.getByText("0/2", { exact: true })
          : page.getByLabel("Available ink: 0 of 2", { exact: true }),
      ).toBeVisible();
      await expect
        .poll(async () => (await pom.getBoard("playerOne")).pendingEffects.length)
        .toBe(0);
      await expect(
        page.getByRole("button", { name: "Simba - Protective Cub, cost 2", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Exerted", exact: true })).toHaveCount(2);
      await capture(page, info, "bodyguard-paid");
    });
    test("selects two singers for a revealed song", async ({ page }, info) => {
      const pom = await reveal(page, "dash-payment-sing-together");
      await page.getByRole("button", { name: "Open target selector", exact: true }).click();
      const dialog = page.locator(".card-target-dialog");
      await expect(dialog).toBeVisible();
      const singers = dialog.getByRole("button", {
        name: "Toggle selection for Dash Parr - Super Fast",
        exact: true,
      });
      await expect(singers).toHaveCount(3);
      await singers.nth(0).click();
      const confirm = dialog.getByRole("button", { name: "Confirm", exact: true });
      await expect(confirm).toBeDisabled();
      await singers.nth(1).click();
      await expect(confirm).toBeEnabled();
      await capture(page, info, "singers-selected");
      await commitClick(page, confirm);
      await expect(dialog).toBeHidden();
      await expect(
        viewport.name === "mobile"
          ? page.getByRole("button", { name: "Discard pile (1 cards)", exact: true }).first()
          : page.getByLabel("Discard cards: 1", { exact: true }),
      ).toBeVisible();
      await expect
        .poll(async () => (await pom.getBoard("playerOne")).pendingEffects.length)
        .toBe(0);
      await capture(page, info, "song-paid");
    });
  });
}
