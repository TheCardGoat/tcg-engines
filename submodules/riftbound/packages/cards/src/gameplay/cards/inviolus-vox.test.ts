import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  small,
  unit,
  id,
  setup,
  end,
  choose,
  conquer,
} from "../testing/unleashed-combat-utility.ts";

describe("Inviolus Vox", () => {
  it("Inviolus Vox chooses a friendly unit on conquest and its bonus expires", () => {
    const game = setup(
      { board: [{ cardId: id(27) }, { cardId: small }] },
      { board: [{ cardId: unit }] },
    );
    const source = game.id("p1", id(27)),
      target = game.id("p1", small, "board");
    conquer(game, source);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    choose(game, [[target]]);
    expect(might(game.state, game.state.cards[target])).toBe(10);
    end(game);
    expect(might(game.state, game.state.cards[target])).toBe(2);
  });
});
