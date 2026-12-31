import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  small,
  unit,
  gear,
  id,
  setup,
  end,
  play,
  choose,
} from "../testing/unleashed-combat-utility.ts";

describe("Pridestalker", () => {
  it("Pridestalker triggers on its own unit plays and can boost an enemy", () => {
    const game = setup({ legend: id(183), hand: [small] }, { board: [{ cardId: unit }] });
    play(game, small);
    const target = game.id("p2", unit, "board");
    choose(game, [[target]]);
    expect(might(game.state, game.state.cards[target])).toBe(5);
    end(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
  it("Pridestalker does not trigger when its controller plays a gear", () => {
    const game = setup({ legend: id(183), hand: [gear], board: [{ cardId: unit }] });
    play(game, gear);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
});
