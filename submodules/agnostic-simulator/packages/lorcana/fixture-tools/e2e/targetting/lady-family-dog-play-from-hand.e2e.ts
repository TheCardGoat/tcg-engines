import { ladyFamilyDog } from "@tcg/lorcana-cards/cards/008";
import { heiheiBoatSnack, lefouBumbler, mauiHeroToAll } from "@tcg/lorcana-cards/cards/001";
import { cardByName, expect, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";

const PLAYER_ONE_VIEW = "playerOne" as const;

const cardLabel = (card: { name: string; version?: string }) =>
  card.version ? `${card.name} - ${card.version}` : card.name;

const LADY_FIXTURE = {
  id: "lady-family-dog-play-from-hand",
  name: "Lady - Family Dog: Play from Hand",
  description: "Verifies SOMEONE TO CARE FOR prompts the player to choose a ≤2-cost character.",
  playerOne: {
    inkwell: 10,
    hand: [ladyFamilyDog, heiheiBoatSnack, lefouBumbler, mauiHeroToAll],
    deck: 5,
  },
  playerTwo: {
    deck: 5,
  },
  skipPreGame: true,
} as const;

async function playLady(pom: LorcanaSimulatorPom) {
  await pom.goto({ fixture: LADY_FIXTURE, view: PLAYER_ONE_VIEW });
  await cardByName(pom.page, cardLabel(ladyFamilyDog)).click();
  await pom.page
    .getByRole("menuitem", { name: `Play: ${ladyFamilyDog.cost} ink`, exact: true })
    .click();
  const guidance = pom.page.getByRole("region", { name: "Active player guidance" });
  await expect(guidance).toContainText("SOMEONE TO CARE FOR");
  return guidance;
}

test.describe("Lady - Family Dog: SOMEONE TO CARE FOR", () => {
  test("accepting offers only characters with cost 2 or less from hand", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    const playerOne = pom.asBottomPlayer();
    const guidance = await playLady(pom);
    await guidance.getByRole("button", { name: "Yes", exact: true }).click();

    const heihei = cardByName(page, cardLabel(heiheiBoatSnack));
    await expect(heihei).toHaveClass(/card-face--valid-target/);
    await expect(cardByName(page, cardLabel(lefouBumbler))).toHaveClass(/card-face--valid-target/);
    await expect(
      page.getByTestId("hand-zone-playerOne").locator(".card-face--valid-target"),
    ).toHaveCount(2);
    const maui = cardByName(page, cardLabel(mauiHeroToAll));
    await expect(maui).toBeVisible();
    await expect(maui).not.toHaveClass(/card-face--valid-target/);
    const before = await pom.getStatus(PLAYER_ONE_VIEW);
    await heihei.click();
    await pom.waitForStateChange(before.stateID, PLAYER_ONE_VIEW);
    await expect(playerOne).toHaveCardInZone({ card: cardLabel(heiheiBoatSnack), zone: "play" });
    await expect(playerOne).toHaveCardInZone({ card: cardLabel(lefouBumbler), zone: "hand" });
    await expect(playerOne).toHaveCardInZone({ card: cardLabel(mauiHeroToAll), zone: "hand" });
  });

  test("allows declining the optional without playing another card", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);
    const guidance = await playLady(pom);
    const before = await pom.getStatus(PLAYER_ONE_VIEW);
    await guidance.getByRole("button", { name: "No", exact: true }).click();
    await pom.waitForStateChange(before.stateID, PLAYER_ONE_VIEW);
    const playerOne = pom.asBottomPlayer();
    await expect(playerOne).toHaveCardInZone({ card: cardLabel(ladyFamilyDog), zone: "play" });
    for (const card of [heiheiBoatSnack, lefouBumbler, mauiHeroToAll]) {
      await expect(playerOne).toHaveCardInZone({ card: cardLabel(card), zone: "hand" });
    }
    const after = await playerOne.getBoard();
    expect(after.bagEffects).toHaveLength(0);
    expect(after.pendingEffects).toHaveLength(0);
  });
});
