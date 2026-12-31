import { describe, expect, it } from "bun:test";
import { LorcanaMultiplayerTestEngine, createMockCharacter } from "@tcg/lorcana-engine/testing";
import { aladdinGenieMischievousPals } from "./059-aladdin-genie-mischievous-pals";
import { aladdinGenieMischievousPalsEnchanted } from "./232-aladdin-genie-mischievous-pals-enchanted";

const aladdinShiftBase = createMockCharacter({
  id: "aladdin-genie-mischievous-pals-shift-base",
  name: "Aladdin",
  cost: 2,
});

const bottomCardOne = createMockCharacter({
  id: "aladdin-genie-mischievous-pals-bottom-one",
  name: "Bottom One",
  cost: 1,
});

const bottomCardTwo = createMockCharacter({
  id: "aladdin-genie-mischievous-pals-bottom-two",
  name: "Bottom Two",
  cost: 1,
});

const drawnCards = Array.from({ length: 3 }, (_, index) =>
  createMockCharacter({
    id: `aladdin-genie-mischievous-pals-drawn-${index + 1}`,
    name: `Drawn ${index + 1}`,
    cost: 1,
  }),
);

describe("Aladdin & Genie - Mischievous Pals", () => {
  it("can shift onto a character named Aladdin", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      hand: [aladdinGenieMischievousPals],
      inkwell: 3,
      play: [aladdinShiftBase],
    });

    const shiftTarget = testEngine.findCardInstanceId(aladdinShiftBase, "play", "player_one");

    expect(
      testEngine.asPlayerOne().playCard(aladdinGenieMischievousPals, {
        cost: { cost: "shift", shiftTarget },
      }),
    ).toBeSuccessfulCommand();

    expect(testEngine.asPlayerOne().getCardZone(aladdinGenieMischievousPals)).toBe("play");
  });

  it("puts selected hand cards on the bottom of the deck and draws that many plus one", () => {
    const testEngine = LorcanaMultiplayerTestEngine.createWithFixture({
      hand: [aladdinGenieMischievousPals, bottomCardOne, bottomCardTwo],
      inkwell: aladdinGenieMischievousPals.cost,
      deck: drawnCards,
    });

    expect(testEngine.asPlayerOne().playCard(aladdinGenieMischievousPals)).toBeSuccessfulCommand();
    expect(
      testEngine.asPlayerOne().resolvePendingByCard(aladdinGenieMischievousPals, {
        resolveOptional: true,
        targets: [bottomCardOne, bottomCardTwo],
      }),
    ).toBeSuccessfulCommand();

    expect(testEngine.asPlayerOne().getCardZone(bottomCardOne)).toBe("deck");
    expect(testEngine.asPlayerOne().getCardZone(bottomCardTwo)).toBe("deck");
    for (const card of drawnCards) {
      expect(testEngine.asPlayerOne().getCardZone(card)).toBe("hand");
    }
  });
});

// SLEIGHT OF HAND's "any number" includes zero. Accepting that choice completes
// its first instruction; declining the initial may does not. CR 6.1.3–6.1.5.1.
for (const card of [aladdinGenieMischievousPals, aladdinGenieMischievousPalsEnchanted]) {
  describe(`${card.id}: SLEIGHT OF HAND zero-card choice`, () => {
    for (const keepCard of [false, true]) {
      it(`draws one after accepting zero with ${keepCard ? "a card" : "no cards"} left in hand`, () => {
        const engine = LorcanaMultiplayerTestEngine.createWithFixture({
          hand: keepCard ? [card, bottomCardOne] : [card],
          inkwell: card.cost,
          deck: [drawnCards[0]!],
        });
        try {
          const player = engine.asPlayerOne();
          expect(player.playCard(card)).toBeSuccessfulCommand();
          expect(
            player.resolvePendingByCard(card, {
              resolveOptional: true,
              targets: [],
            }),
          ).toBeSuccessfulCommand();
          expect(engine.asServer().getCardZone(drawnCards[0]!)).toBe("hand");
          if (keepCard) expect(engine.asServer().getCardZone(bottomCardOne)).toBe("hand");
          expect(player.getBagCount()).toBe(0);
          expect(player.getPendingEffects()).toHaveLength(0);
        } finally {
          engine.dispose();
        }
      });
    }

    it("does not draw when the initial optional effect is declined", () => {
      const engine = LorcanaMultiplayerTestEngine.createWithFixture({
        hand: [card, bottomCardOne],
        inkwell: card.cost,
        deck: [drawnCards[0]!],
      });
      try {
        const player = engine.asPlayerOne();
        expect(player.playCard(card)).toBeSuccessfulCommand();
        expect(
          player.resolvePendingByCard(card, { resolveOptional: false }),
        ).toBeSuccessfulCommand();
        expect(engine.asServer().getCardZone(drawnCards[0]!)).toBe("deck");
        expect(engine.asServer().getCardZone(bottomCardOne)).toBe("hand");
        expect(player.getBagCount()).toBe(0);
      } finally {
        engine.dispose();
      }
    });
  });
}
