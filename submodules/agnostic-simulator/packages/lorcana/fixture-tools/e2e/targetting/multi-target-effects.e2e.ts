import { lastditchEffort, divebomb } from "@tcg/lorcana-cards/cards/003";
import { loseTheWay } from "@tcg/lorcana-cards/cards/006";
import {
  minnieMouseAlwaysClassy,
  mauiHeroToAll,
  mickeyMouseTrueFriend,
} from "@tcg/lorcana-cards/cards/001";
import { madamMimRivalOfMerlin, theQueenCommandingPresence } from "@tcg/lorcana-cards/cards/002";
import { powerlineWorldsGreatestRockStar } from "@tcg/lorcana-cards/cards/009";
import {
  darkwingDuckCoolUnderPressure,
  donaldDuckAlongForTheRide,
} from "@tcg/lorcana-cards/cards/011";
import { cardByName, expect, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";

const PLAYER_ONE_VIEW = "playerOne" as const;
const cardLabel = (card: { name: string; version?: string }) =>
  card.version ? `${card.name} - ${card.version}` : card.name;
const MULTI_TARGET_FIXTURE = {
  id: "multi-target",
  name: "Multi Target",
  description: "Exercises multi-target simulator interactions.",
  playerOne: {
    inkwell: 20,
    hand: [divebomb, loseTheWay, lastditchEffort, mickeyMouseTrueFriend],
    play: [
      minnieMouseAlwaysClassy,
      theQueenCommandingPresence,
      mauiHeroToAll,
      { card: donaldDuckAlongForTheRide, exerted: true },
    ],
  },
  playerTwo: {
    play: [madamMimRivalOfMerlin, darkwingDuckCoolUnderPressure, powerlineWorldsGreatestRockStar],
  },
  skipPreGame: true,
} as const;

test.describe("Complex Targeting", () => {
  test("UI interactions resolve multi-target effects with harness-backed assertions", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    const playerOne = pom.asBottomPlayer();
    await pom.goto({ fixture: MULTI_TARGET_FIXTURE, view: PLAYER_ONE_VIEW });

    async function chooseTarget(label: string) {
      const target = cardByName(page, label);
      await expect(target).toHaveClass(/card-face--valid-target/);
      const before = await pom.getStatus(PLAYER_ONE_VIEW);
      await target.click();
      await pom.waitForStateChange(before.stateID, PLAYER_ONE_VIEW);
    }

    async function play(action: typeof divebomb | typeof lastditchEffort | typeof loseTheWay) {
      await cardByName(page, cardLabel(action)).click();
      await page.getByRole("menuitem", { name: `Play: ${action.cost} ink`, exact: true }).click();
    }

    await cardByName(page, cardLabel(theQueenCommandingPresence)).click();
    await page.getByRole("menuitem", { name: "Quest for 2 lore", exact: true }).click();
    await chooseTarget(cardLabel(powerlineWorldsGreatestRockStar));
    await chooseTarget(cardLabel(minnieMouseAlwaysClassy));

    await expect(playerOne).toHaveCardStrength({
      card: cardLabel(powerlineWorldsGreatestRockStar),
      value: powerlineWorldsGreatestRockStar.strength - 4,
    });
    await expect(playerOne).toHaveCardStrength({
      card: cardLabel(minnieMouseAlwaysClassy),
      value: minnieMouseAlwaysClassy.strength + 4,
    });

    await play(divebomb);
    await chooseTarget(cardLabel(mauiHeroToAll));
    await chooseTarget(cardLabel(powerlineWorldsGreatestRockStar));

    await expect(playerOne).toHaveCardInZone({
      card: cardLabel(mauiHeroToAll),
      zone: "discard",
    });
    await expect(playerOne).toHaveCardInZone({
      card: cardLabel(powerlineWorldsGreatestRockStar),
      zone: "discard",
    });

    await play(lastditchEffort);
    await chooseTarget(cardLabel(madamMimRivalOfMerlin));
    await chooseTarget(cardLabel(minnieMouseAlwaysClassy));

    await expect(playerOne).toHaveCardReadyState({
      card: cardLabel(madamMimRivalOfMerlin),
      readyState: "exerted",
    });
    await expect(playerOne).toHaveCardKeywordValue({
      card: cardLabel(minnieMouseAlwaysClassy),
      keyword: "challenger",
      value: 2,
    });

    await play(loseTheWay);
    await chooseTarget(cardLabel(darkwingDuckCoolUnderPressure));
    await page
      .getByRole("region", { name: "Active player guidance" })
      .getByRole("button", { name: "Yes", exact: true })
      .click();
    await chooseTarget(cardLabel(mickeyMouseTrueFriend));

    await expect(playerOne).toHaveCardReadyState({
      card: cardLabel(darkwingDuckCoolUnderPressure),
      readyState: "exerted",
    });
    await expect(playerOne).toHaveCardInZone({
      card: cardLabel(mickeyMouseTrueFriend),
      zone: "discard",
    });
    const finalBoard = await playerOne.getBoard();
    expect(finalBoard.pendingEffects).toHaveLength(0);
    expect(finalBoard.bagEffects).toHaveLength(0);
    await expect(page.getByRole("region", { name: "Active player guidance" })).toBeHidden();
  });
});
