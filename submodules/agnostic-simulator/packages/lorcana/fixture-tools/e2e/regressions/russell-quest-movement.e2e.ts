import type { Page } from "@playwright/test";
import {
  buildRegressionFixturePath,
  expect,
  findCardIdByLabel,
  LorcanaSimulatorPom,
  test,
} from "../support/lorcana-test.js";

async function openEventLog(page: Page) {
  const log = page.getByRole("region", { name: "Event log" });
  if (!(await log.isVisible())) {
    await page.getByRole("button", { name: "Open event log", exact: true }).click();
  }
  return log;
}

test("Russell moves with his companion from their current location to the chosen destination", async ({
  page,
}) => {
  const pom = new LorcanaSimulatorPom(page);
  await pom.gotoPath(buildRegressionFixturePath("russell-quest-movement", { view: "playerOne" }));
  const board = await pom.getBoard("playerOne");
  const destinationId = findCardIdByLabel(
    board,
    "player_one",
    "play",
    "Rapunzel's Tower - Taken by the Vine",
  );

  await page
    .getByRole("button", { name: "Russell - Junior Wilderness Explorer, cost 2", exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Quest for 1 lore", exact: true }).click();
  await page.getByRole("button", { name: "Open target selector", exact: true }).click();
  const dialog = page.locator(".card-target-dialog");
  await dialog
    .getByRole("button", { name: "Toggle selection for Mickey Mouse - True Friend", exact: true })
    .click();
  await dialog
    .getByRole("button", {
      name: "Toggle selection for Rapunzel's Tower - Taken by the Vine",
      exact: true,
    })
    .click();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();

  const destination = page.locator(
    `section.location-cluster[data-location-cluster-id="${destinationId}"]`,
  );
  await expect(
    destination.getByRole("button", {
      name: "Russell - Junior Wilderness Explorer, cost 2",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    destination.getByRole("button", { name: "Mickey Mouse - True Friend, cost 3", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeVisible();
  const log = await openEventLog(page);
  await expect(log).toContainText("Moved Russell - Junior Wilderness Explorer");
  await expect(log).not.toContainText("Russell - Junior Wilderness Explorer was banished");
});

test("Carl can accept his automatic move without choosing a companion", async ({ page }) => {
  const pom = new LorcanaSimulatorPom(page);
  await pom.gotoPath(
    buildRegressionFixturePath("bug-45-moana-kakamora-leader-gathering-forces", {
      view: "playerOne",
    }),
  );
  const board = await pom.getBoard("playerOne");
  const destinationId = findCardIdByLabel(
    board,
    "player_one",
    "hand",
    "Rapunzel's Tower - Taken by the Vine",
  );
  await page.getByLabel("Rapunzel's Tower - Taken by the Vine, cost 4", { exact: true }).click();
  await page.getByRole("menuitem", { name: "Play: 4 ink", exact: true }).click();
  await page.getByRole("button", { name: "Open target selector", exact: true }).click();
  await page
    .locator(".card-target-dialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();

  const destination = page.locator(
    `section.location-cluster[data-location-cluster-id="${destinationId}"]`,
  );
  await expect(
    destination.getByRole("button", {
      name: "Carl Fredricksen - On the Move, cost 4",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    destination.getByRole("button", { name: "Colonel Hathi - On the March, cost 5", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pass Turn", exact: true })).toBeVisible();
  await expect(await openEventLog(page)).toContainText("Moved Carl Fredricksen - On the Move");
});
