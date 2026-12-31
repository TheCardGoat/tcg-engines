import { describe, expect, it } from "bun:test";
import { LorcanaMultiplayerTestEngine, createMockCharacter } from "../testing";

const source = createMockCharacter({
  id: "scry-automation-source",
  name: "Scry Automation Source",
  cost: 3,
  abilities: [
    {
      type: "triggered",
      name: "Look at the top four",
      trigger: { event: "play", on: "SELF", timing: "when" },
      effect: {
        type: "scry",
        amount: 4,
        destinations: [
          {
            zone: "hand",
            min: 0,
            max: 1,
            filters: [
              { type: "card-type", cardType: "character" },
              { type: "cost", comparison: "lte", value: 2 },
            ],
          },
          { zone: "deck-bottom", remainder: true, ordering: "player-choice" },
        ],
      },
    },
  ],
});

describe("scry automation uses the native top of the deck", () => {
  for (const deckSize of [2, 4, 8]) {
    for (const hasEligibleCharacter of [true, false]) {
      it(`resolves ${deckSize} cards with ${hasEligibleCharacter ? "an eligible character" : "no eligible character"} without conceding`, () => {
        // Fixture decks run from bottom to top. When the deck is longer than
        // the look window, the first four cards must never enter the choice.
        const deck = Array.from({ length: deckSize }, (_, index) =>
          createMockCharacter({
            id: `scry-deck-card-${index}`,
            name: `Deck Card ${index}`,
            cost: hasEligibleCharacter && index === deckSize - 1 ? 2 : 5,
          }),
        );
        const game = LorcanaMultiplayerTestEngine.createWithFixture({
          hand: [source],
          inkwell: source.cost,
          deck,
        });

        try {
          expect(game.asPlayerOne().playCard(source)).toBeSuccessfulCommand();

          const result = game.asServer().takeAutomatedActionForCurrentActor();

          expect(result.selectedCandidate?.family).toBe("resolveBag");
          expect(result.finalResult.success).toBe(true);
          expect(result.fallbackTaken).not.toBe("concede");
          expect(game.asServer().getWinner()).toBeUndefined();
          expect(game.asPlayerOne().getBagCount()).toBe(0);
          expect(game.asPlayerOne().getPendingEffects()).toHaveLength(0);
          expect(game.asPlayerOne().getZonesCardCount()).toMatchObject({
            hand: hasEligibleCharacter ? 1 : 0,
            deck: deckSize - (hasEligibleCharacter ? 1 : 0),
          });
          if (hasEligibleCharacter) {
            expect(game.asPlayerOne().getCardZone(deck[deckSize - 1]!)).toBe("hand");
          }
          for (const bottomCard of deck.slice(0, Math.max(0, deckSize - 4))) {
            expect(game.asPlayerOne().getCardZone(bottomCard)).toBe("deck");
          }
        } finally {
          game.dispose();
        }
      });
    }
  }
});
