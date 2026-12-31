import { describe, expect, it } from "vitest";

import {
  burrower,
  unit,
  gear,
  big,
  setup,
  settle,
  fund,
  choose,
  events,
  move,
  accept,
} from "../testing/spiritforged-inspection.ts";

describe("Void Burrower", () => {
  function conquer() {
    const game = setup({ legend: burrower, deck: [unit, gear, big], board: [{ cardId: unit }] });
    move(game, game.id("p1", unit, "board"));
    game.pass();
    game.pass();
    return game;
  }
  it("exhausts the legend at trigger finalization before revealing on resolution", () => {
    const game = conquer();
    const legend = game.id("p1", burrower),
      [chosen, recycled, next] = game.state.players.p1.deck;
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.state.cards[legend].ready).toBe(false);
    expect(events(game, "revealed")).toEqual([]);
    settle(game);
    choose(game, [chosen]);
    expect(game.state.pendingPlays?.[0].original.zone).toBe("banished");
    expect(game.state.players.p1.deck).toEqual([next, recycled]);
    fund(game, unit);
    game.playerOne.play(chosen);
    expect(game.state.cards[chosen].location).toBe("p1:base");
  });
  it("may decline without exhausting or revealing", () => {
    const game = conquer();
    const original = game.state.players.p1.deck;
    accept(game, false);
    expect(game.state.cards[game.id("p1", burrower)].ready).toBe(true);
    expect(game.state.players.p1.deck).toEqual(original);
    expect(events(game, "revealed")).toEqual([]);
  });
  it("cannot pay its exhaust cost again on a second conquest in the same turn", () => {
    const game = setup({
      legend: burrower,
      deck: [unit, gear, big],
      board: [{ cardId: unit }, { cardId: big }],
    });
    move(game, game.id("p1", unit, "board"));
    game.pass();
    game.pass();
    accept(game);
    choose(game, []);
    expect(game.state.cards[game.id("p1", burrower)].ready).toBe(false);
    game.playerOne.move([game.id("p1", big, "board")], "battlefield:1");
    game.pass();
    game.pass();
    settle(game);
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    expect(game.state).toEqual(before);
    accept(game, false);
    expect(events(game, "revealedDeck")).toHaveLength(1);
    expect(game.state.players.p1.points).toBe(2);
  });
  it("uses the conquering opponent's legend, deck, and choices on their turn", () => {
    const game = setup({}, { legend: burrower, deck: [gear, unit], board: [{ cardId: unit }] });
    game.playerOne.endTurn();
    settle(game);
    const chosen = game.state.players.p2.deck[0];
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    game.pass();
    game.pass();
    accept(game, true, "p2");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
    choose(game, [chosen], "p2");
    fund(game, unit, "p2");
    game.playerTwo.play(chosen);
    expect(game.state.cards[chosen]).toMatchObject({
      owner: "p2",
      controller: "p2",
      location: "p2:base",
    });
  });
  it("does not trigger for an opponent's conquer", () => {
    const game = setup({ deck: [unit], board: [{ cardId: unit }] }, { legend: burrower });
    move(game, game.id("p1", unit, "board"));
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(events(game, "revealed")).toEqual([]);
    expect(game.state.cards[game.id("p2", burrower)].ready).toBe(true);
  });
});
