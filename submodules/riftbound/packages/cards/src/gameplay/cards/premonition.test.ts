import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import { unitId, settle, fund, cast, setup } from "../testing/spiritforged-spells.ts";

describe("Premonition", () => {
  it("Premonition draws three at Reaction timing while another spell waits", () => {
    const game = setup(["sfd-087-221", "sfd-097-221"]),
      unit = game.id("p1", unitId),
      deck = game.state.players.p1.deck.length;
    fund(game, "sfd-097-221");
    game.playerOne.play(game.id("p1", "sfd-097-221"), { targets: [[unit]] });
    cast(game, "sfd-087-221");
    expect(game.state.players.p1.deck).toHaveLength(deck - 3);
    expect(might(game.state, game.state.cards[unit])).toBe(9);
    game.playerOne.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[unit])).toBe(4);
  });
});
