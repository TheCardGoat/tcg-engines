import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  crescent,
  unit,
  big,
  retreat,
  flash,
  portal,
  runes,
  setup,
  settle,
  fund,
  start,
  cast,
  repeat,
} from "../testing/unleashed-linked-locations.ts";

describe("Crescent Strike", () => {
  it("deals four to its chosen enemy and one to every other enemy at that battlefield", () => {
    const game = setup(
      { hand: [crescent], board: [{ cardId: unit, location: "battlefield:1" }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
        ],
      },
    );
    const primary = game.id("p2", big, "board"),
      [other, base] = game.ids("p2", unit, "board");
    cast(game, crescent, [["battlefield:0"], [primary]]);
    expect(game.state.cards[primary].damage).toBe(4);
    expect(game.state.cards[other].damage).toBe(1);
    expect(game.state.cards[base].damage).toBe(0);
    expect(game.state.cards[game.id("p1", unit, "board")].damage).toBe(0);
  });
  it("rejects a primary target at a different battlefield, in base, or friendly", () => {
    const game = setup(
      { hand: [crescent], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }, { cardId: unit }] },
    );
    fund(game, crescent);
    for (const target of [...game.ids("p2", unit, "board"), game.id("p1", unit, "board")])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", crescent, "hand"),
        targets: [["battlefield:0"], [target]],
      });
  });
  for (const response of [retreat, flash])
    it(`still hits other enemies if ${response} removes the primary target`, () => {
      const game = setup(
        { hand: [crescent] },
        {
          hand: [response],
          board: [
            { cardId: big, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      );
      const primary = game.id("p2", big, "board"),
        other = game.id("p2", unit, "board");
      start(game, crescent, [["battlefield:0"], [primary]]);
      cast(game, response, [[primary]], "p2");
      expect(game.state.cards[primary].damage).toBe(0);
      expect(game.state.cards[other].damage).toBe(1);
    });
  it("charges Deflect only for the chosen unit and can damage untargetable bystanders", () => {
    const game = setup(
      { hand: [crescent] },
      {
        board: [
          { cardId: "unl-030-219", location: "battlefield:0" },
          { cardId: "unl-t02", location: "battlefield:0" },
          { cardId: "sfd-105-221", location: "battlefield:0" },
        ],
      },
    );
    const primary = game.id("p2", "unl-030-219", "board");
    fund(game, crescent);
    const action = {
      type: "play" as const,
      card: game.id("p1", crescent, "hand"),
      targets: [["battlefield:0"], [primary]],
    };
    game.playerOne.expectFailure(action);
    game.power("p1", runes.body, 1);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[game.id("p2", "unl-t02")].zone).toBe("removed");
    expect(game.state.cards[game.id("p2", "sfd-105-221", "board")].damage).toBe(1);
  });
  it("Repeat remaps the battlefield binding and the excluded primary target", () => {
    const game = setup(
      { hand: [crescent], board: [{ cardId: portal }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const [first, second] = game.ids("p2", big, "board"),
      others = game.ids("p2", unit, "board");
    repeat(game);
    fund(game, crescent);
    fund(game, crescent);
    const action = {
      type: "play" as const,
      card: game.id("p1", crescent, "hand"),
      repeat: [0],
      targets: [["battlefield:0"], [first], ["battlefield:1"], [second]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    settle(game);
    for (const target of [first, second]) expect(game.state.cards[target].damage).toBe(4);
    for (const target of others) expect(game.state.cards[target].damage).toBe(1);
  });
});
