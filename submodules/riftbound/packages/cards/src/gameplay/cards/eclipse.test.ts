import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  small,
  unit,
  big,
  retreat,
  id,
  setup,
  settle,
  fund,
  cast,
  end,
  play,
} from "../testing/unleashed-combat-utility.ts";

describe("Eclipse", () => {
  it("Eclipse reduces undamaged Might to zero without killing, then Predicts", () => {
    const game = setup({ hand: [id(63)], deck: [big, small] }, { board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    play(game, id(63), { targets: [[target]] });
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    expect(might(game.state, game.state.cards[target])).toBe(0);
    expect(game.state.cards[target].zone).toBe("board");
    game.playerOne.chooseCards([]);
    settle(game);
    end(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("Eclipse still Predicts if its target leaves in response", () => {
    const game = setup(
      { hand: [id(63)], deck: [big] },
      { hand: [retreat], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit, "board");
    fund(game, id(63));
    game.playerOne.play(game.id("p1", id(63)), { targets: [[target]] });
    cast(game, retreat, [[target]], "p2");
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.playerOne.chooseCards([game.state.players.p1.deck[0]]);
    settle(game);
    expect(game.state.cards[target].zone).toBe("hand");
  });
});
