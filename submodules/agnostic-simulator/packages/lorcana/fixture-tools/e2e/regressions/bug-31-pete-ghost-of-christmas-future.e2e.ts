import {
  expect,
  test,
  buildRegressionFixturePath,
  findCardIdByLabel,
  LorcanaSimulatorPom,
} from "../support/lorcana-test.js";

const PLAYER_ONE_VIEW = "playerOne" as const;
const PLAYER_ONE_ID = "player_one";
const REGRESSION_PATH = buildRegressionFixturePath("bug-31-pete-ghost-of-christmas-future");

test.describe("Bug 31 - Pete, Ghost of Christmas Future", () => {
  test("FOREBODING GLANCE triggers on quest with cards under and resolves the scry", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await pom.gotoPath(REGRESSION_PATH);

    const beforeQuest = await pom.getBoard(PLAYER_ONE_VIEW);
    const peteId = findCardIdByLabel(
      beforeQuest,
      PLAYER_ONE_ID,
      "play",
      "Pete - Ghost of Christmas Future",
    );

    expect(beforeQuest.cards[peteId]?.cardsUnder).toHaveLength(1);
    const handBefore = beforeQuest.players[PLAYER_ONE_ID]?.handCount ?? 0;
    const deckBefore = beforeQuest.players[PLAYER_ONE_ID]?.deckCount ?? 0;

    const questResult = await pom.execute(PLAYER_ONE_VIEW, "quest", { cardId: peteId });
    expect(questResult.success).toBe(true);
    await pom.waitForStateChange(beforeQuest.stateID, PLAYER_ONE_VIEW);

    // The simulator starts the only mandatory trigger automatically.
    const scry = page.getByTestId("scry-resolution-overlay");
    await expect(
      scry.getByRole("heading", { name: "Pete - Ghost of Christmas Future" }),
    ).toBeVisible();
    await expect(page.getByText(/Started resolving FOREBODING GLANCE/).first()).toBeVisible();

    const revealed = await pom.getBoard(PLAYER_ONE_VIEW);
    expect(revealed.players[PLAYER_ONE_ID]?.lore).toBe(1);
    expect(revealed.bagEffects).toHaveLength(0);
    expect(revealed.pendingChoice?.type).toBe("action-effect");
    expect(revealed.pendingEffects).toHaveLength(1);

    const revealedCard = scry.locator(
      '[data-testid^="destination-card-"][data-testid*=":deck-bottom:"]',
    );
    await expect(revealedCard).toHaveCount(1);
    await revealedCard.click();

    const handDestination = page.locator('[data-testid^="scry-row-cards-"][data-testid*=":hand:"]');
    await expect(handDestination.locator('[data-testid^="destination-card-"]')).toHaveCount(1);

    const beforeConfirm = await pom.getBoard(PLAYER_ONE_VIEW);
    await expect(page.getByTestId("scry-confirm-button")).toBeEnabled();
    await page.getByTestId("scry-confirm-button").click();
    await pom.waitForStateChange(beforeConfirm.stateID, PLAYER_ONE_VIEW);

    await expect(page.getByTestId("scry-resolution-overlay")).toBeHidden();

    const afterConfirm = await pom.getBoard(PLAYER_ONE_VIEW);
    expect(afterConfirm.pendingEffects).toHaveLength(0);
    expect(afterConfirm.players[PLAYER_ONE_ID]?.handCount).toBe(handBefore + 1);
    expect(afterConfirm.players[PLAYER_ONE_ID]?.deckCount).toBe(deckBefore - 1);
  });
});
