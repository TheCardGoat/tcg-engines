import { expect, findCardIdByLabel, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";

const PLAYER_ONE_VIEW = "playerOne" as const;
const PLAYER_ONE_ID = "player_one";
const PLAYER_SELECTION_FIXTURE_ID = "player-selection";

async function playCardByLabel(pom: LorcanaSimulatorPom, label: string): Promise<void> {
  const board = await pom.getBoard(PLAYER_ONE_VIEW);
  const cardId = findCardIdByLabel(board, PLAYER_ONE_ID, "hand", label);
  const previousStateId = board.stateID;

  const result = await pom.execute(PLAYER_ONE_VIEW, "playCard", { cardId });
  expect(result.success).toBe(true);
  await pom.waitForStateChange(previousStateId, PLAYER_ONE_VIEW);
}

test.describe("Player selection flows", () => {
  test("Water Has Memory opens player selection, then opens the scry overlay", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.goto({ fixtureId: PLAYER_SELECTION_FIXTURE_ID, view: PLAYER_ONE_VIEW });

    await playCardByLabel(pom, "Water Has Memory");

    const dialog = page.getByRole("dialog", { name: "Water Has Memory" });
    const confirm = dialog.getByRole("button", { name: "Confirm", exact: true });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("button", { name: "Opponent", exact: true }).click();
    await expect(dialog).toBeHidden();

    const overlay = page.getByTestId("scry-resolution-overlay");
    await expect(overlay).toBeVisible();
    await expect(
      overlay.getByRole("img", { name: "And Then Along Came Zeus", exact: true }),
    ).toBeVisible();
    await expect(overlay.locator('[data-testid^="destination-card-"]')).toHaveCount(4);
  });
});
