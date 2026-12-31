import { describe, expect, it } from "vitest";

import { suggestedActions } from "../../../../engine/src/index.ts";

import {
  reckoner,
  unit,
  big,
  setup,
  settle,
  fund,
  start,
  cast,
} from "../testing/location-restrictions.ts";

describe("Minotaur Reckoner", () => {
  it("prevents standard movement to base for both players without exhausting the unit", () => {
    const game = setup(
      { board: [{ cardId: reckoner }, { cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", unit),
      b = game.id("p2", big);
    game.playerOne.expectFailure({ type: "move", cards: [a], destination: "p1:base" });
    expect(game.state.cards[a].ready).toBe(true);
    expect([...suggestedActions(game.state, "p1")]).not.toContainEqual({
      type: "move",
      cards: [a],
      destination: "p1:base",
    });
    game.playerOne.endTurn();
    game.playerTwo.expectFailure({ type: "move", cards: [b], destination: "p2:base" });
    expect(game.state.cards[b].ready).toBe(true);
  });
  it("allows choosing a prohibited spell move but negates only movement on resolution", () => {
    const game = setup({
      hand: ["ogn-173-298"],
      board: [{ cardId: reckoner }, { cardId: unit, location: "battlefield:0", ready: false }],
    });
    const target = game.id("p1", unit);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[target]],
      destinations: ["p1:base"],
    });
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.events.filter((event) => event.type === "moved")).toEqual([]);
  });
  it("rechecks its live presence after a response returns it to hand", () => {
    const game = setup({
      hand: ["ogs-011-024", "ogn-104-298"],
      board: [{ cardId: reckoner }, { cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit),
      source = game.id("p1", reckoner);
    start(game, "ogs-011-024", [[target]]);
    cast(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[target].location).toBe("p1:base");
    expect(
      game.state.events.filter((event) => event.type === "moved" && event.card === target),
    ).toHaveLength(1);
  });
  it("does not prohibit a control effect's recall", () => {
    const game = setup(
      { hand: ["ogn-203-298"], board: [{ cardId: reckoner }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    cast(game, "ogn-203-298", [[target]]);
    expect(game.state.cards[target]).toMatchObject({ controller: "p1", location: "p1:base" });
    expect(
      game.state.events.filter((event) => event.type === "recalled" && event.card === target),
    ).toHaveLength(1);
    expect(game.state.events.filter((event) => event.type === "moved")).toEqual([]);
  });
  it("does not prohibit combat's recall of surviving attackers", () => {
    const game = setup(
      { hand: ["ogn-050-298", "ogn-050-298"], board: [{ cardId: reckoner }, { cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const a = game.id("p1", unit),
      b = game.id("p2", big);
    cast(game, "ogn-050-298", [[a]]);
    cast(game, "ogn-050-298", [[b]]);
    game.playerOne.move([a], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([b]);
    game.playerTwo.assignDamage([a]);
    expect(game.state.cards[a]).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.state.cards[b].zone).toBe("board");
    expect(game.state.cards[a].movesThisTurn).toBe(1);
  });
});
