import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import { card, unit, setup, settle, play } from "../testing/spiritforged-utility.ts";

describe("Heart of Dark Ice", () => {
  it.each(["p1", "p2"] as const)(
    "Heart of Dark Ice grants temporary Might to a %s unit",
    (player) => {
      const game = setup(
        { board: [{ cardId: card(52) }, { cardId: unit }] },
        { board: [{ cardId: unit }] },
      );
      const id = game.id("p1", card(52)),
        target = game.id(player, unit);
      game.playerOne.activate(id, 0, { targets: [[target]] });
      expect(game.state.cards[id].ready).toBe(false);
      expect(might(game.state, game.state.cards[target])).toBe(4);
      settle(game);
      expect(might(game.state, game.state.cards[target])).toBe(7);
      game.playerOne.endTurn();
      expect(might(game.state, game.state.cards[target])).toBe(4);
    },
  );
  it("Heart of Dark Ice cannot modify a target that leaves in response", () => {
    const game = setup({ hand: ["ogn-104-298"], board: [{ cardId: card(52) }, { cardId: unit }] });
    const target = game.id("p1", unit);
    game.playerOne.activate(game.id("p1", card(52)), 0, { targets: [[target]] });
    play(game, "ogn-104-298", [[target]]);
    expect(game.state.cards[target].zone).toBe("hand");
    expect(game.state.cards[target].modifiers).toEqual([]);
  });
});
