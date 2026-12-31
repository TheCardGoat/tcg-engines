import { describe, expect, it } from "vitest";

import { card, setup, settle, fund } from "../testing/spiritforged-units.ts";

describe("Sea Monkey", () => {
  it("Sea Monkey's optional Energy payment produces a respondable buff trigger", () => {
    const game = setup({ hand: [card(98)] });
    fund(game, card(98));
    game.energy("p1", 1);
    const id = game.id("p1", card(98));
    game.playerOne.play(id, { payAdditional: true });
    expect(game.state.cards[id].buff).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
});
