import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { list, cat, dog, setup, play, activate } from "../testing/chosen-tags.ts";

describe("The List weakens", () => {
  it("The List weakens a matching enemy and cannot target a different tag", () => {
    const game = setup({}, { board: [{ cardId: cat }, { cardId: dog }] }),
      id = play(game, list, "Cat"),
      target = game.id("p2", cat, "board"),
      wrong = game.id("p2", dog, "board");
    const before = might(game.state, game.state.cards[target]);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [[wrong]] });
    activate(game, id, target);
    expect(might(game.state, game.state.cards[target])).toBe(Math.max(0, before - 2));
    expect(game.state.cards[id].ready).toBe(false);
  });
});
