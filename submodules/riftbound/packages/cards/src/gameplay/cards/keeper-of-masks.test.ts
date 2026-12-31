import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";

import {
  keeper,
  reflection,
  unit,
  retreat,
  runes,
  setup,
  settle,
  start,
  cast,
  one,
  end,
  value,
} from "../testing/reflection-copies.ts";

describe("Keeper of Masks", () => {
  it("creates two exhausted copies without recursively triggering their copied play abilities", () => {
    const game = setup({ hand: [keeper] });
    start(game, keeper);
    one(game);
    const tokens = game.ids("p1", reflection, "board");
    expect(tokens).toHaveLength(2);
    for (const id of tokens) expect(value(game, id)).toBe(0);
    settle(game);
    expect(game.ids("p1", reflection, "board")).toHaveLength(2);
    for (const id of tokens) {
      expect(value(game, id)).toBe(1);
      expect(game.state.cards[id]).toMatchObject({ ready: false, location: "p1:base" });
      expect(keyword(game.state, game.state.cards[id], "hidden")).toBe(1);
      expect(keyword(game.state, game.state.cards[id], "temporary")).toBe(1);
    }
    end(game);
    end(game);
    for (const id of tokens) expect(game.state.cards[id].zone).toBe("removed");
    expect(game.state.cards[game.id("p1", keeper)].zone).toBe("trash");
  });
  it("plays both Hidden Reflections at Keeper's battlefield", () => {
    const game = setup({ hand: [keeper], board: [{ cardId: unit, location: "battlefield:0" }] });
    game.power("p1", runes.mind);
    game.playerOne.hide(game.id("p1", keeper), "battlefield:0");
    end(game);
    end(game);
    const id = game.id("p1", keeper, "hidden");
    game.playerOne.play(id);
    settle(game);
    for (const token of game.ids("p1", reflection, "board"))
      expect(game.state.cards[token].location).toBe("battlefield:0");
    expect(game.ids("p1", reflection, "board")).toHaveLength(2);
  });
  it("cannot copy Keeper after it leaves during the reflexive response window", () => {
    const game = setup({ hand: [keeper, retreat] });
    start(game, keeper);
    one(game);
    const id = game.id("p1", keeper, "board");
    cast(game, retreat, [[id]]);
    for (const token of game.ids("p1", reflection, "board")) {
      expect(value(game, token)).toBe(0);
      expect(keyword(game.state, game.state.cards[token], "temporary")).toBe(0);
    }
  });
});
