import { describe, expect, it } from "vitest";

import { might, keyword } from "../../../../engine/src/index.ts";

import {
  small,
  unit,
  big,
  id,
  setup,
  settle,
  fund,
  end,
  play,
} from "../testing/unleashed-combat-utility.ts";

describe("Square Up", () => {
  it("increases a unit's Might while it attacks", () => {
    const game = setup(
      { hand: [id(17)], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p1", unit, "board");
    play(game, id(17), { targets: [[target]] });
    game.playerOne.move([target], "battlefield:0");
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(8);
  });
  it("Square Up pays its discard before granting both Assault effects", () => {
    const game = setup({ hand: [id(17), small], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board"),
      discard = game.id("p1", small, "hand");
    fund(game, id(17));
    const action = {
      type: "play" as const,
      card: game.id("p1", id(17)),
      repeat: [0],
      targets: [[target], [target]],
      costs: [[discard]],
    };
    game.playerOne.expectFailure({ ...action, costs: [] });
    game.act("p1", action);
    expect(game.state.cards[discard].zone).toBe("trash");
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(0);
    settle(game);
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(8);
    end(game);
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(0);
  });
});
