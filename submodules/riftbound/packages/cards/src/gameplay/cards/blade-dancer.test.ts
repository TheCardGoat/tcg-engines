import { describe, expect, it } from "vitest";

import {
  irelia,
  dancer,
  unit,
  stun,
  runes,
  setup,
  settle,
  cast,
  strength,
} from "../testing/targeting-events.ts";

describe("Blade Dancer", () => {
  it("Blade Dancer readies the triggering unit without targeting it again", () => {
    const game = setup({ legend: dancer, hand: [stun], board: [{ cardId: irelia, ready: false }] });
    const target = game.id("p1", irelia);
    cast(game, stun, [[target]]);
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    game.power("p1", runes.chaos);
    game.playerOne.chooseTargets([], { payCost: true });
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ ready: true, stunned: true });
    expect(strength(game)).toBe(6);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === target),
    ).toHaveLength(1);
    expect(game.state.cards[game.id("p1", dancer)].ready).toBe(false);
  });
  it("Blade Dancer can pay its conquer trigger to ready the legend", () => {
    const game = setup({ legend: dancer, hand: [stun], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, stun, [[target]]);
    game.power("p1", runes.body);
    game.playerOne.chooseTargets([], { payCost: true });
    settle(game);
    game.playerOne.move([target], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    game.energy("p1", 1);
    game.playerOne.chooseTargets([], { payCost: true });
    settle(game);
    expect(game.state.cards[game.id("p1", dancer)].ready).toBe(true);
  });
  it("Blade Dancer cannot ready a subject that has left the board", () => {
    const game = setup({
      legend: dancer,
      hand: [stun, "ogn-104-298"],
      board: [{ cardId: unit, ready: false }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, stun, [[target]]);
    game.power("p1", runes.body);
    game.playerOne.chooseTargets([], { payCost: true });
    cast(game, "ogn-104-298", [[target]]); // This second choice has its own optional trigger; decline it.
    settle(game);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[target].zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "readied" && e.card === target)).toHaveLength(
      0,
    );
  });
});
