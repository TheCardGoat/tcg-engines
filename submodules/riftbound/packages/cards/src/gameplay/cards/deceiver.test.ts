import { describe, expect, it } from "vitest";

import { definition, keyword } from "../../../../engine/src/index.ts";

import {
  deceiver,
  reflection,
  unit,
  broker,
  setup,
  settle,
  one,
  end,
  copy,
  value,
} from "../testing/reflection-copies.ts";

describe("Deceiver's scored battlefield and later copy target", () => {
  function conquer() {
    const game = setup({ legend: deceiver, hand: [unit], board: [{ cardId: broker }] });
    game.playerOne.move([game.id("p1", broker)], "battlefield:0");
    one(game);
    settle(game);
    return game;
  }
  it("pays discard and exhaust before playing a ready Reflection, then chooses another unit there", () => {
    const game = conquer(),
      legend = game.id("p1", deceiver),
      discard = game.id("p1", unit, "hand");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { costs: [[discard]], payCost: true });
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.cards[discard].zone).toBe("trash");
    one(game);
    const token = copy(game),
      target = game.id("p1", broker);
    expect(game.state.cards[token]).toMatchObject({ ready: true, location: "battlefield:0" });
    expect(value(game, token)).toBe(0);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[token]] });
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(definition(game.state.cards[token]).name).toBe("Honest Broker");
    expect(keyword(game.state, game.state.cards[token], "temporary")).toBe(1);
  });
  it("declining preserves the legend and the hand", () => {
    const game = conquer();
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[game.id("p1", deceiver)].ready).toBe(true);
    expect(game.ids("p1", reflection)).toHaveLength(0);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("also triggers on hold and fixes its location to the scored battlefield", () => {
    const game = setup({
      legend: deceiver,
      hand: [unit],
      board: [{ cardId: broker, location: "battlefield:1" }],
    });
    end(game);
    end(game);
    game.playerOne.chooseTargets([], { costs: [[game.id("p1", unit, "hand")]], payCost: true });
    one(game);
    const token = copy(game);
    expect(game.state.cards[token].location).toBe("battlefield:1");
    game.playerOne.chooseTargets([[game.id("p1", broker)]]);
    settle(game);
    expect(definition(game.state.cards[token]).name).toBe("Honest Broker");
  });
});
