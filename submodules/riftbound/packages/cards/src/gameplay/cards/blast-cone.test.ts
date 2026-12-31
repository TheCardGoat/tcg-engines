import { describe, expect, it } from "vitest";

import {
  vex,
  cone,
  charm,
  unit,
  retreat,
  setup,
  settle,
  cast,
  move,
  choose,
} from "../testing/unleashed-movement-triggers.ts";

describe("Blast Cone", () => {
  it("offers an enemy move on play, then a separate exhaustion cost to stun that unit", () => {
    const game = setup({ hand: [cone] }, { board: [{ cardId: unit }] });
    const enemy = game.id("p2", unit, "board");
    cast(game, cone, []);
    choose(game, [[enemy]], ["battlefield:0"]);
    settle(game);
    const source = game.id("p1", cone, "board");
    expect(game.state.cards[source].ready).toBe(true);
    expect(game.state.cards[enemy].stunned).toBe(false);
    choose(game);
    expect(game.state.cards[source].ready).toBe(false);
    settle(game);
    expect(game.state.cards[enemy]).toMatchObject({ location: "battlefield:0", stunned: true });
  });
  it("allows the play move and the subsequent stun to be declined independently", () => {
    const game = setup({ hand: [cone] }, { board: [{ cardId: unit }] });
    cast(game, cone, []);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("p2:base");
    const moving = setup(
      { hand: [charm], board: [{ cardId: cone }] },
      { board: [{ cardId: unit }] },
    );
    const enemy = moving.id("p2", unit, "board");
    cast(moving, charm, [[enemy]], "p1", ["battlefield:0"]);
    moving.playerOne.chooseTargets([], { payCost: false });
    settle(moving);
    expect(moving.state.cards[enemy].stunned).toBe(false);
    expect(moving.state.cards[moving.id("p1", cone, "board")].ready).toBe(true);
  });
  it("does not trigger when the opponent moves their own unit or when you move a friendly unit", () => {
    const game = setup(
      { board: [{ cardId: cone }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    move(game, game.id("p1", unit, "board"));
    expect(game.state.prompt).toBeUndefined();
    game.pass();
    game.pass();
    settle(game);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:1");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
  });
  it("its paid stun triggers Vex at the moved enemy's battlefield", () => {
    const game = setup(
      { hand: [charm], board: [{ cardId: cone }, { cardId: vex }] },
      { board: [{ cardId: unit }] },
    );
    const enemy = game.id("p2", unit, "board"),
      source = game.id("p1", cone, "board");
    cast(game, charm, [[enemy]], "p1", ["battlefield:0"]);
    choose(game);
    settle(game);
    expect(game.state.cards[enemy].stunned).toBe(true);
    expect(game.state.cards[source].ready).toBe(false);
    choose(game);
    settle(game);
    expect(game.state.cards[game.id("p1", vex, "board")].location).toBe("battlefield:0");
  });
  it("does not stun a moved unit that leaves the board before resolution", () => {
    const game = setup(
      { hand: [charm], board: [{ cardId: cone }] },
      { hand: [retreat], board: [{ cardId: unit }] },
    );
    const enemy = game.id("p2", unit, "board");
    cast(game, charm, [[enemy]], "p1", ["battlefield:0"]);
    choose(game);
    cast(game, retreat, [[enemy]], "p2");
    expect(game.state.cards[enemy].zone).toBe("hand");
    expect(game.state.cards[enemy].stunned).toBe(false);
  });
  it("cannot pay exhaustion again for a second move in the turn", () => {
    const game = setup(
      { hand: [charm, charm], board: [{ cardId: cone }] },
      { board: [{ cardId: unit }, { cardId: unit }] },
    );
    const [first, second] = game.ids("p2", unit, "board");
    cast(game, charm, [[first]], "p1", ["battlefield:0"]);
    choose(game);
    settle(game);
    // Close the non-combat showdown before playing the next normal spell.
    game.pass();
    game.pass();
    settle(game);
    cast(game, charm, [[second]], "p1", ["battlefield:1"]);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    if (game.state.prompt) {
      game.playerOne.chooseTargets([], { payCost: false });
      settle(game);
    }
    expect(game.state.cards[second].stunned).toBe(false);
  });
});
