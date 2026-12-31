import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  sivir,
  unit,
  small,
  big,
  setup,
  settle,
  attack,
  choose,
  fight,
} from "../testing/spiritforged-combat.ts";

describe("Sivir, Ambitious", () => {
  it("requires two extra Power when targeted", () => expectDeflectPayment("sfd-120-221", 2));
  it.each([
    [small, 0, 5],
    ["ogn-271-298", 0, 6],
    [unit, 2, 5],
  ] as const)(
    "remembers %s's lethal boundary with %i existing damage",
    (defender, marked, excess) => {
      const game = setup(
        { board: [{ cardId: sivir }] },
        {
          board: [{ cardId: defender, damage: marked, location: "battlefield:0" }, { cardId: big }],
        },
      );
      attack(game, [game.id("p1", sivir)]);
      fight(game);
      expect(game.state.showdown?.excessDamage?.p1).toBe(excess);
      choose(game, game.id("p2", big));
      settle(game);
      expect(game.state.cards[game.id("p2", big)].damage).toBe(excess);
    },
  );
});
