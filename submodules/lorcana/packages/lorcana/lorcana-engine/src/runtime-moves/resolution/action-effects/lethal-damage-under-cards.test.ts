// CR 6.2.3 and 6.7.6: banish triggers use the character's information from
// before it left play, including the cards that were under it.
import { describe, expect, it } from "bun:test";
import {
  LorcanaMultiplayerTestEngine,
  PLAYER_TWO,
  createMockAction,
  createMockCharacter,
} from "../../../testing";

const observer = createMockCharacter({
  id: "lethal-under-observer",
  name: "Under Card Observer",
  cost: 1,
  abilities: [
    {
      type: "triggered",
      trigger: {
        event: "banish",
        on: "YOUR_OTHER_CHARACTERS",
        timing: "whenever",
        restrictions: [{ type: "during-turn", whose: "opponent" }],
      },
      condition: { type: "trigger-subject-had-card-under" },
      effect: {
        type: "optional",
        effect: {
          type: "draw",
          amount: {
            type: "trigger-target-attribute",
            attribute: "cards-under-count-before-banish",
          },
        },
      },
    },
  ],
});
const victim = createMockCharacter({
  id: "lethal-under-victim",
  name: "Victim",
  cost: 1,
  willpower: 4,
});
const under = createMockCharacter({ id: "lethal-under-card", name: "Under Card", cost: 1 });
function damageAction(kind: "deal-damage" | "put-damage") {
  return createMockAction({
    id: `lethal-under-${kind}`,
    name: "One Damage",
    cost: 0,
    abilities: [{ type: "action", effect: { type: kind, amount: 1, target: "CHOSEN_CHARACTER" } }],
  });
}

describe("lethal damage preserves under-card information", () => {
  for (const kind of ["deal-damage", "put-damage"] as const) {
    for (const count of [0, 1, 2]) {
      it(`${kind} draws for ${count} cards under the banished character`, () => {
        const action = damageAction(kind);
        const game = LorcanaMultiplayerTestEngine.createWithFixture(
          { hand: [action], deck: 3 },
          {
            play: [
              observer,
              { card: victim, damage: 3, cardsUnder: Array.from({ length: count }, () => under) },
            ],
            deck: 5,
          },
        );
        try {
          expect(game.getCardsUnder(victim)).toHaveLength(count);
          expect(
            game.asPlayerOne().playCard(action, { targets: [victim] }),
          ).toBeSuccessfulCommand();
          expect(game.asPlayerTwo().getCardZone(victim)).toBe("discard");
          expect(game.getCardsUnder(victim)).toHaveLength(0);
          expect(game.asPlayerTwo().getBagCount()).toBe(count > 0 ? 1 : 0);
          if (count > 0) {
            expect(
              game.asPlayerTwo().resolvePendingByCard(observer, { resolveOptional: true }),
            ).toBeSuccessfulCommand();
          }
          expect(game.asPlayerTwo().getCardsInZone("hand", PLAYER_TWO).count).toBe(count);
          expect(game.asPlayerTwo().getBagCount()).toBe(0);
        } finally {
          game.dispose();
        }
      });
    }
  }

  it("allows declining the draw after lethal damage", () => {
    const action = damageAction("deal-damage");
    const game = LorcanaMultiplayerTestEngine.createWithFixture(
      { hand: [action], deck: 3 },
      { play: [observer, { card: victim, damage: 3, cardsUnder: [under, under] }], deck: 5 },
    );
    try {
      expect(game.asPlayerOne().playCard(action, { targets: [victim] })).toBeSuccessfulCommand();
      expect(game.asPlayerTwo().getBagCount()).toBe(1);
      expect(
        game.asPlayerTwo().resolvePendingByCard(observer, { resolveOptional: false }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerTwo().getCardsInZone("hand", PLAYER_TWO).count).toBe(0);
      expect(game.asPlayerTwo().getBagCount()).toBe(0);
    } finally {
      game.dispose();
    }
  });

  it("does not trigger an opponent-turn ability during its controller's own turn", () => {
    const action = damageAction("deal-damage");
    const game = LorcanaMultiplayerTestEngine.createWithFixture({
      hand: [action],
      play: [observer, { card: victim, damage: 3, cardsUnder: [under] }],
      deck: 5,
    });
    try {
      expect(game.asPlayerOne().playCard(action, { targets: [victim] })).toBeSuccessfulCommand();
      expect(game.asPlayerOne().getCardZone(victim)).toBe("discard");
      expect(game.asPlayerOne().getBagCount()).toBe(0);
      expect(game.asPlayerOne().getZonesCardCount().hand).toBe(0);
    } finally {
      game.dispose();
    }
  });
});
