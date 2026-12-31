import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  unit,
  discipline,
  bird,
  id,
  setup,
  settle,
  fund,
  play,
} from "../testing/unleashed-combat-utility.ts";

describe("Flurry of Feathers", () => {
  it("Flurry of Feathers can choose four Birds without a spell on the chain", () => {
    const game = setup({ hand: [id(44)] });
    play(game, id(44), { modes: [1] });
    const tokens = game.ids("p1", bird, "board");
    expect(tokens).toHaveLength(4);
    for (const token of tokens)
      expect(game.state.cards[token]).toMatchObject({ location: "p1:base", ready: false });
  });
  it("Flurry of Feathers can counter an opponent's spell", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: unit }] }, { hand: [id(44)] });
    const target = game.id("p1", unit, "board"),
      spell = game.id("p1", discipline);
    fund(game, discipline);
    game.playerOne.play(spell, { targets: [[target]] });
    fund(game, id(44), "p2");
    game.playerTwo.play(game.id("p2", id(44)), { modes: [0], targets: [[spell]] });
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.ids("p2", bird, "board")).toHaveLength(0);
  });
});
