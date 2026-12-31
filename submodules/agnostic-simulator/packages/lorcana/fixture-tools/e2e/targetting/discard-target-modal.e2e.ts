import { partOfYourWorld, mickeyMouseTrueFriend } from "@tcg/lorcana-cards/cards/001";
import { expect, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";

const PLAYER_ONE_VIEW = "playerOne" as const;

const cardLabel = (card: { name: string; version?: string }) =>
  card.version ? `${card.name} - ${card.version}` : card.name;

const DISCARD_TARGET_FIXTURE = {
  id: "discard-target-modal",
  name: "Discard Target Modal",
  description: "Auto-opens the universal target modal for discard targeting.",
  playerOne: {
    inkwell: 10,
    hand: [partOfYourWorld],
    discard: [mickeyMouseTrueFriend],
  },
  playerTwo: {
    deck: 5,
  },
  skipPreGame: true,
} as const;

test.describe("Discard target modal", () => {
  test("auto-opens the target modal when resolving a discard-targeting effect", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    const playerOne = pom.asBottomPlayer();
    await pom.goto({ fixture: DISCARD_TARGET_FIXTURE, view: PLAYER_ONE_VIEW });

    const board = await pom.getBoard(PLAYER_ONE_VIEW);
    const playerOneId = String(board.playerOrder[0]);
    const [partOfYourWorldId] = board.players[playerOneId].hand;
    const [targetId] = board.players[playerOneId].discard;

    const played = await pom.execute(PLAYER_ONE_VIEW, "playCard", {
      cardId: partOfYourWorldId,
    });

    expect(played.success, played.reason).toBe(true);
    const targetDialog = page.getByRole("dialog", {
      name: /return a character from your discard to your hand/i,
    });
    await expect(targetDialog).toBeVisible();
    await expect(
      targetDialog.getByRole("button", {
        name: new RegExp(`Toggle selection for ${cardLabel(mickeyMouseTrueFriend)}`, "i"),
      }),
    ).toBeVisible();

    await targetDialog
      .getByRole("button", {
        name: new RegExp(`Toggle selection for ${cardLabel(mickeyMouseTrueFriend)}`, "i"),
      })
      .click();
    // A single required target resolves on selection.
    await expect(targetDialog).toBeHidden();
    const resolved = await pom.getBoard("authoritative");
    expect(resolved.players[playerOneId].hand).toEqual([targetId]);
    expect(resolved.players[playerOneId].discard).toEqual([partOfYourWorldId]);

    await expect(playerOne).toHaveCardInZone({
      card: cardLabel(mickeyMouseTrueFriend),
      zone: "hand",
    });
  });
});
