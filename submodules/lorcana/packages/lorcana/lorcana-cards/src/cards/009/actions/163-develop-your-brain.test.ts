import { describe, expect, it } from "bun:test";
import { LorcanaMultiplayerTestEngine, PLAYER_ONE } from "@tcg/lorcana-engine/testing";
import { aladdinPrinceAli, healingGlow, tinkerBellPeterPansAlly } from "../../001";
import { developYourBrain } from "./163-develop-your-brain";

describe("Develop Your Brain", () => {
  it("looks at the top 2 cards, puts one into hand, and the other on the bottom of the deck", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      hand: [developYourBrain],
      inkwell: developYourBrain.cost,
      deck: [healingGlow, tinkerBellPeterPansAlly, aladdinPrinceAli],
    });

    expect(
      testEngine.asPlayerOne().playCard(developYourBrain, {
        destinations: [
          { zone: "hand", cards: tinkerBellPeterPansAlly },
          { zone: "deck-bottom", cards: aladdinPrinceAli },
        ],
      }),
    ).toBeSuccessfulCommand();

    expect(testEngine.asPlayerOne().getCardZone(tinkerBellPeterPansAlly)).toBe("hand");
    const bottomDeckCardId = testEngine.getCardInstanceIdsInZone("deck", PLAYER_ONE).at(0);

    expect(bottomDeckCardId).toBeDefined();
    expect(testEngine.getCardDefinitionId(bottomDeckCardId!)).toBe(aladdinPrinceAli.id);
  });
});
