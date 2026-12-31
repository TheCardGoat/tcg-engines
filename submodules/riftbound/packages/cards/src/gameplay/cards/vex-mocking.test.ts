import { describe, expect, it } from "vitest";
import { expectCombatMightKeyword, expectTankAssignment } from "../testing/keywords.ts";

import {
  vex,
  prison,
  unit,
  retreat,
  flash,
  setup,
  settle,
  cast,
  choose,
} from "../testing/unleashed-movement-triggers.ts";

describe("Vex, Mocking", () => {
  it("gets Shield only while defending", () => {
    expectCombatMightKeyword("unl-055-219", "shield", 1);
  });
  it("must be assigned damage before a non-Tank ally", () => {
    expectTankAssignment("unl-055-219");
  });
  it("moves to the battlefield where its controller stunned an enemy", () => {
    const game = setup(
      { hand: [prison], board: [{ cardId: vex }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", vex, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, prison, [[enemy]]);
    choose(game);
    settle(game);
    expect(game.state.cards[source]).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.cards[enemy].stunned).toBe(true);
  });
  it("ignores friendly stuns, enemy base stuns, and an opponent stunning their own unit", () => {
    const game = setup(
      {
        hand: [prison, prison],
        board: [{ cardId: vex }, { cardId: unit, location: "battlefield:0" }],
      },
      { hand: [prison], board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, prison, [[game.id("p1", unit, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    const [base, field] = game.ids("p2", unit, "board");
    cast(game, prison, [[base]]);
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.endTurn();
    settle(game);
    cast(game, prison, [[field]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", vex, "board")].location).toBe("p1:base");
  });
  it("keeps the stun event's battlefield if the enemy subsequently moves to base", () => {
    const game = setup(
      { hand: [prison], board: [{ cardId: vex }] },
      { hand: [flash], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit, "board");
    cast(game, prison, [[enemy]]);
    choose(game);
    cast(game, flash, [[enemy]], "p2");
    expect(game.state.cards[enemy].location).toBe("p2:base");
    expect(game.state.cards[game.id("p1", vex, "board")].location).toBe("battlefield:0");
  });
  it("does not move a Vex that leaves the board in response", () => {
    const game = setup(
      { hand: [prison, retreat], board: [{ cardId: vex }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", vex, "board");
    cast(game, prison, [[game.id("p2", unit, "board")]]);
    choose(game);
    cast(game, retreat, [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
  });
  it("can decline and does not trigger again for an already stunned enemy", () => {
    const game = setup(
      { hand: [prison, prison], board: [{ cardId: vex }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit, "board");
    cast(game, prison, [[enemy]]);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    cast(game, prison, [[enemy]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", vex, "board")].location).toBe("p1:base");
  });
});
