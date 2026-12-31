import { describe, expect, it } from "vitest";

import {
  faefolk,
  unit,
  retreat,
  flash,
  setup,
  settle,
  cast,
  move,
} from "../testing/unleashed-forced-movement.ts";

describe("Irresistible Faefolk", () => {
  it("optionally draws an enemy from base to the movement destination", () => {
    const game = setup({ board: [{ cardId: faefolk }] }, { board: [{ cardId: unit }] });
    const source = game.id("p1", faefolk, "board"),
      enemy = game.id("p2", unit, "board");
    move(game, source);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[enemy]], { payCost: true });
    settle(game);
    expect(game.state.cards[enemy]).toMatchObject({
      location: "battlefield:0",
      ready: true,
      movesThisTurn: 1,
    });
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p1",
      defender: "p2",
      combat: true,
    });
  });
  it("can decline its trigger", () => {
    const game = setup({ board: [{ cardId: faefolk }] }, { board: [{ cardId: unit }] });
    move(game, game.id("p1", faefolk, "board"));
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("p2:base");
  });
  it("does not trigger on a move to base", () => {
    const game = setup(
      { board: [{ cardId: faefolk, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    move(game, game.id("p1", faefolk, "board"), "p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it.each([retreat, flash])(
    "retains the original battlefield if the source responds with %s",
    (response) => {
      const game = setup(
        { hand: [response], board: [{ cardId: faefolk }] },
        { board: [{ cardId: unit }] },
      );
      const source = game.id("p1", faefolk, "board"),
        enemy = game.id("p2", unit, "board");
      move(game, source);
      game.playerOne.chooseTargets([[enemy]], { payCost: true });
      cast(game, response, [[source]]);
      expect(game.state.cards[enemy].location).toBe("battlefield:0");
      expect(game.state.cards[source].zone).toBe(response === retreat ? "hand" : "board");
    },
  );
  it("revalidates the board incarnation and rejects friendly targets", () => {
    const game = setup(
      { board: [{ cardId: faefolk }, { cardId: unit }] },
      { hand: [retreat], board: [{ cardId: unit }] },
    );
    const enemy = game.id("p2", unit, "board");
    move(game, game.id("p1", faefolk, "board"));
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", unit, "board")]],
      payCost: true,
    });
    game.playerOne.chooseTargets([[enemy]], { payCost: true });
    cast(game, retreat, [[enemy]], "p2");
    expect(game.state.cards[enemy].zone).toBe("hand");
  });
  it("allows a unit already there without creating another movement event", () => {
    const game = setup(
      { board: [{ cardId: faefolk }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit, "board");
    move(game, game.id("p1", faefolk, "board"));
    game.playerOne.chooseTargets([[enemy]], { payCost: true });
    settle(game);
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === enemy)).toHaveLength(0);
  });
});
