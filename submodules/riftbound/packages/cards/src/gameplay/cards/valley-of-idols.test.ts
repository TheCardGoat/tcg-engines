import { describe, expect, it } from "vitest";

import {
  valley,
  unit,
  retreat,
  setup,
  settle,
  fund,
  cast,
  choose,
} from "../testing/unleashed-battlefield-choices.ts";

describe("Valley of Idols", () => {
  it("pays Energy during finalization and buffs the newly played unit", () => {
    const game = setup(valley, {
      hand: [unit],
      board: [{ cardId: "ogn-044-298", location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "hand");
    fund(game, unit);
    game.playerOne.play(target, { location: "battlefield:0" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.energy("p1", 1);
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[target].buff).toBe(0);
    settle(game);
    expect(game.state.cards[target].buff).toBe(1);
  });
  for (const location of ["p1:base", "battlefield:1"] as const)
    it(`ignores a unit played to ${location}`, () => {
      const game = setup(valley, {
        hand: [unit],
        board: [
          { cardId: "ogn-044-298", location: "battlefield:0" },
          { cardId: "ogn-044-298", location: "battlefield:1" },
        ],
      });
      fund(game, unit);
      game.playerOne.play(game.id("p1", unit, "hand"), { location });
      settle(game);
      expect(game.state.prompt).toBeUndefined();
    });
  it("lets the opponent pay for a Bird played by Walking Roost without targeting or Deflect costs", () => {
    const game = setup(
      valley,
      { hand: ["unl-130-219"] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    cast(game, "unl-130-219");
    game.playerTwo.chooseLocation("battlefield:0");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.energy("p2", 1);
    choose(game);
    expect(game.state.cards[game.id("p2", "unl-t02", "board")].buff).toBe(1);
    expect(game.state.events.filter((e) => e.type === "targeted")).toEqual([]);
  });
  it("can decline a payment and does not refund it when the subject leaves", () => {
    const game = setup(valley, {
      hand: [unit, unit, retreat],
      board: [{ cardId: "ogn-044-298", location: "battlefield:0" }],
    });
    const [first, second] = game.ids("p1", unit, "hand");
    fund(game, unit);
    game.playerOne.play(first, { location: "battlefield:0" });
    choose(game, [], false);
    expect(game.state.cards[first].buff).toBe(0);
    fund(game, unit);
    game.playerOne.play(second, { location: "battlefield:0" });
    game.energy("p1", 1);
    game.playerOne.chooseTargets([], { payCost: true });
    cast(game, retreat, [[second]]);
    expect(game.state.cards[second]).toMatchObject({ zone: "hand", buff: 0 });
    expect(game.state.players.p1.energy).toBe(0);
  });
});
