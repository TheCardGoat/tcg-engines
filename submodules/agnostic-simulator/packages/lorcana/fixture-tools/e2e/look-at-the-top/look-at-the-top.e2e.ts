import type { Locator, Page } from "@playwright/test";
import {
  developYourBrain,
  hakunaMatata,
  mickeyMouseTrueFriend,
  reflection,
} from "@tcg/lorcana-cards/cards/001";
import { brunoMadrigalOutOfTheShadows } from "@tcg/lorcana-cards/cards/004";
import { moanaDeterminedExplorer, robinHoodSharpshooter } from "@tcg/lorcana-cards/cards/005";
import { loseTheWay } from "@tcg/lorcana-cards/cards/006";
import { theFamilyMadrigal } from "@tcg/lorcana-cards/cards/007";
import { downInNewOrleans } from "@tcg/lorcana-cards/cards/008";
import { expect, findCardIdByLabel, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";

const PLAYER_ONE_VIEW = "playerOne" as const;
const PLAYER_ONE_ID = "player_one";

// Use a small, known deck. The general browsing fixture also has unrelated quest triggers.
const FIXTURE = {
  id: "scry-destinations",
  name: "Scry destinations",
  description: "Choose cards from a known top three, four or five.",
  skipPreGame: true,
  playerOne: {
    inkwell: 8,
    hand: [developYourBrain, reflection, theFamilyMadrigal, downInNewOrleans],
    play: [robinHoodSharpshooter],
    deck: [
      mickeyMouseTrueFriend,
      moanaDeterminedExplorer,
      loseTheWay,
      hakunaMatata,
      reflection,
      brunoMadrigalOutOfTheShadows,
    ],
  },
  playerTwo: { play: [mickeyMouseTrueFriend], deck: [reflection] },
} as const;

const BRUNO = "Bruno Madrigal - Out of the Shadows";
const MOANA = "Moana - Determined Explorer";
const cards = '[data-testid^="destination-card-"]';

function row(page: Page, zone: "hand" | "deck-top" | "deck-bottom" | "play", index: number) {
  return page.getByTestId(new RegExp(`^scry-row-cards-.*:${zone}:${index}$`));
}

function cardIn(row: Locator, name: string) {
  return row.locator(cards).filter({ has: row.page().getByRole("img", { name, exact: true }) });
}

async function start(pom: LorcanaSimulatorPom, label: string, zone: "hand" | "play" = "hand") {
  await pom.goto({ fixture: FIXTURE, view: PLAYER_ONE_VIEW });
  const board = await pom.getBoard(PLAYER_ONE_VIEW);
  const cardId = findCardIdByLabel(board, PLAYER_ONE_ID, zone, label);
  const move = zone === "hand" ? "playCard" : "quest";
  const result = await pom.execute(PLAYER_ONE_VIEW, move, { cardId });
  expect(result.success, result.reason).toBe(true);
  await pom.waitForStateChange(board.stateID, PLAYER_ONE_VIEW);
  await expect(pom.page.getByTestId("scry-resolution-overlay")).toBeVisible();
  return board;
}

async function confirmScry(pom: LorcanaSimulatorPom) {
  const prior = await pom.getStatus(PLAYER_ONE_VIEW);
  await pom.page.getByTestId("scry-confirm-button").click();
  await pom.waitForStateChange(prior.stateID, PLAYER_ONE_VIEW);
  await expect(pom.page.getByTestId("scry-resolution-overlay")).toBeHidden();
  return pom.getBoard(PLAYER_ONE_VIEW);
}

test.describe("Look at the top of your deck effects", () => {
  test("renders the inline overlay and resolves Develop Your Brain", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    const before = await start(pom, "Develop Your Brain");
    const remaining = row(page, "deck-bottom", 1);
    await expect(remaining.locator(cards)).toHaveCount(2);
    await cardIn(remaining, BRUNO).click();
    await expect(cardIn(row(page, "hand", 0), BRUNO)).toBeVisible();
    const board = await confirmScry(pom);
    expect(board.pendingEffects).toHaveLength(0);
    expect(board.players[PLAYER_ONE_ID]?.handCount).toBe(before.players[PLAYER_ONE_ID]?.handCount);
    await expect(pom.asBottomPlayer()).toHaveCardInZone({ card: BRUNO, zone: "hand" });
  });

  test("supports top-of-deck reordering in the overlay", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    await start(pom, "Reflection");
    const destination = row(page, "deck-top", 0);
    const order = () =>
      destination
        .locator(cards)
        .getByRole("img")
        .evaluateAll((images) => images.map((image) => image.getAttribute("alt")));
    await expect.poll(order).toEqual([BRUNO, "Reflection", "Hakuna Matata"]);
    await destination.getByRole("button", { name: `Move ${BRUNO} right`, exact: true }).click();
    await expect.poll(order).toEqual(["Reflection", BRUNO, "Hakuna Matata"]);
    const board = await confirmScry(pom);
    expect(board.pendingEffects).toHaveLength(0);
  });

  test("The Family Madrigal separates Madrigal characters from songs and excludes other cards", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await start(pom, "The Family Madrigal");
    const remaining = row(page, "deck-top", 2);
    await expect(remaining.locator(cards)).toHaveCount(5);
    await cardIn(remaining, MOANA).click();
    await expect(cardIn(remaining, MOANA)).toBeVisible();
    await expect(row(page, "hand", 0).locator(cards)).toHaveCount(0);
    await expect(row(page, "hand", 1).locator(cards)).toHaveCount(0);
    await cardIn(remaining, BRUNO).click();
    await cardIn(remaining, "Reflection").click();
    await expect(cardIn(row(page, "hand", 0), BRUNO)).toBeVisible();
    await expect(cardIn(row(page, "hand", 1), "Reflection")).toBeVisible();
    const after = await confirmScry(pom);
    expect(after.players[PLAYER_ONE_ID]?.handCount).toBe(FIXTURE.playerOne.hand.length + 1);
    expect(after.pendingEffects).toHaveLength(0);
  });

  test("Robin Hood presents the target choice for an action played from the deck", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    await start(pom, "Robin Hood - Sharpshooter", "play");
    const overlay = page.getByTestId("scry-resolution-overlay");
    await cardIn(overlay, "Lose the Way").click();
    await expect(cardIn(row(page, "play", 0), "Lose the Way")).toBeVisible();
    const after = await confirmScry(pom);
    expect(after.pendingEffects).toHaveLength(1);
    expect(after.pendingChoice?.requestID).toBeDefined();
    const target = page.getByLabel("Mickey Mouse - True Friend, cost 3", { exact: true });
    await expect(target).toHaveClass(/card-face--valid-target/);
    await target.click();
    await pom.waitForStateChange(after.stateID, PLAYER_ONE_VIEW);
    await expect(pom.asBottomPlayer()).toHaveCardReadyState({
      card: "Mickey Mouse - True Friend",
      readyState: "exerted",
    });
  });

  test("only offers legal play targets for Down in New Orleans", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    await start(pom, "Down in New Orleans");
    const remaining = row(page, "deck-bottom", 1);
    const play = row(page, "play", 0);
    await expect(remaining.locator(cards)).toHaveCount(3);
    for (const song of ["Reflection", "Hakuna Matata"]) {
      await cardIn(remaining, song).click();
      await expect(cardIn(remaining, song)).toBeVisible();
      await expect(play.locator(cards)).toHaveCount(0);
    }
    await cardIn(remaining, BRUNO).click();
    await expect(cardIn(play, BRUNO)).toBeVisible();
    await confirmScry(pom);
    await expect(pom.asBottomPlayer()).toHaveCardInZone({ card: BRUNO, zone: "play" });
  });
});
