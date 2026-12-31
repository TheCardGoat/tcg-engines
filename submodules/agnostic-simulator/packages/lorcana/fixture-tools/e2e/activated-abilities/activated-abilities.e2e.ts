import { madamMimRivalOfMerlin, mouseArmor } from "@tcg/lorcana-cards/cards/002";
import { powerlineWorldsGreatestRockStar } from "@tcg/lorcana-cards/cards/009";
import {
  darkwingDuckCoolUnderPressure,
  donaldDuckAlongForTheRide,
} from "@tcg/lorcana-cards/cards/011";
import { expect, test, LorcanaSimulatorPom } from "../support/lorcana-test.js";
import { brunoMadrigalUndetectedUncle, elsaStormChaser } from "@tcg/lorcana-cards/cards/004";
import { merlinCleverClairvoyant } from "@tcg/lorcana-cards/cards/007";

const PLAYER_ONE_VIEW = "playerOne" as const;

const FIXTURE = {
  id: "activated-abilities",
  name: "activated-abilities",
  description: "activated abilities",
  skipPreGame: true,
  playerOne: {
    inkwell: 10,
    play: [mouseArmor, elsaStormChaser, brunoMadrigalUndetectedUncle],
    deck: [merlinCleverClairvoyant, donaldDuckAlongForTheRide],
  },
  playerTwo: {
    play: [madamMimRivalOfMerlin, darkwingDuckCoolUnderPressure, powerlineWorldsGreatestRockStar],
  },
} as const;

test.describe("Activated Abilities", () => {
  test("activate an ability from the card menu and target an opposing character", async ({
    page,
  }) => {
    const pom = new LorcanaSimulatorPom(page);
    const playerOne = pom.asBottomPlayer();

    await pom.goto({ fixture: FIXTURE, view: PLAYER_ONE_VIEW });
    await expect(page.getByRole("region", { name: "Play for Player One" })).toBeVisible();

    await page.getByLabel(/Elsa - Storm Chaser, cost/i).click();
    const beforeActivate = await pom.getStatus();
    await page.getByRole("menuitem", { name: /^TEMPEST/i }).click();
    const target = page.getByLabel(/Madam Mim - Rival of Merlin, cost/i);
    await expect(target).toHaveClass(/card-face--valid-target/);
    await target.click();

    await pom.waitForStateChange(beforeActivate.stateID, PLAYER_ONE_VIEW);

    // Elsa should now be exerted (activated ability costs {E})
    await expect(playerOne).toHaveCardReadyState({
      card: "Elsa - Storm Chaser",
      readyState: "exerted",
    });
  });

  test("offer an activated ability in the menu when a keyword comes first", async ({ page }) => {
    const pom = new LorcanaSimulatorPom(page);

    await pom.goto({ fixture: FIXTURE, view: PLAYER_ONE_VIEW });
    await expect(page.getByRole("region", { name: "Play for Player One" })).toBeVisible();

    // Bruno has Evasive (keyword) BEFORE "YOU JUST HAVE TO SEE IT" (activated ability)
    // This tests that the ability index mapping correctly skips keywords
    await page.getByLabel(/Bruno Madrigal - Undetected Uncle, cost/i).click();

    const abilityButton = page.getByRole("menuitem", { name: /YOU JUST HAVE TO SEE IT/i });
    await expect(abilityButton).toBeVisible();
    await expect(abilityButton).toBeEnabled();
  });

  test("activate ability from the available moves panel", async ({ page }) => {
    await page.setViewportSize({ width: 915, height: 412 });
    const pom = new LorcanaSimulatorPom(page);
    const playerOne = pom.asBottomPlayer();

    await pom.goto({ fixture: FIXTURE, view: PLAYER_ONE_VIEW });
    await expect(page.getByRole("region", { name: "Play for Player One" })).toBeVisible();

    const panel = await pom.openAvailableMoves();

    // Click "Activate Ability" in the available moves panel
    await panel.getByRole("button", { name: "Activate Ability" }).click();

    // Select Elsa as the source card
    await expect(panel.getByText("Select a card to activate.")).toBeVisible();
    await panel.getByRole("button", { name: "Elsa - Storm Chaser" }).click();

    // Elsa has only one activated ability so it should go directly to target selection
    const beforeActivate = await pom.getStatus();
    await panel.getByRole("button", { name: "Madam Mim - Rival of Merlin" }).click();

    await pom.waitForStateChange(beforeActivate.stateID, PLAYER_ONE_VIEW);

    // Verify Elsa is exerted after ability activation
    await expect(playerOne).toHaveCardReadyState({
      card: "Elsa - Storm Chaser",
      readyState: "exerted",
    });
  });
});
