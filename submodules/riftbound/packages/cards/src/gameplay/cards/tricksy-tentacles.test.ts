import { describe, expect, it } from "vitest";

import {
  small,
  unit,
  discipline,
  id,
  setup,
  settle,
  fund,
  cast,
} from "../testing/unleashed-combat-utility.ts";

describe("Tricksy Tentacles", () => {
  it("Tricksy Tentacles moves enemy units from different origins to one battlefield", () => {
    const game = setup(
      { hand: [id(54)] },
      {
        board: [
          { cardId: unit },
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const units = game.ids("p2", unit, "board"),
      extra = game.id("p2", small, "board");
    fund(game, id(54));
    const action = {
      type: "play" as const,
      card: game.id("p1", id(54)),
      targets: [units],
      destinations: ["battlefield:1" as const],
    };
    game.playerOne.expectFailure({ ...action, targets: [[...units, extra]] });
    game.act("p1", action);
    settle(game);
    for (const target of units) expect(game.state.cards[target].location).toBe("battlefield:1");
    expect(game.state.cards[extra].location).toBe("battlefield:0");
  });
  it("Tricksy Tentacles requires a maximal legal subset when a response raises total Might", () => {
    const game = setup(
      { hand: [id(54)] },
      {
        hand: [discipline],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const units = game.ids("p2", unit, "board");
    fund(game, id(54));
    game.playerOne.play(game.id("p1", id(54)), { targets: [units], destinations: ["p2:base"] });
    cast(game, discipline, [[units[0]]], "p2");
    expect(game.state.prompt?.type).toBe("targetSubset");
    game.playerOne.expectFailure({ type: "chooseTargetSubset", targets: [[]] });
    game.playerOne.chooseTargetSubset([[units[0]]]);
    settle(game);
    expect(game.state.cards[units[0]].location).toBe("p2:base");
    expect(game.state.cards[units[1]].location).toBe("battlefield:0");
  });
  it("Tricksy Tentacles permits zero units and rejects movement into the caster's base", () => {
    const game = setup(
      { hand: [id(54)] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, id(54));
    const card = game.id("p1", id(54));
    game.playerOne.expectFailure({
      type: "play",
      card,
      targets: [[game.id("p2", small, "board")]],
      destinations: ["p1:base"],
    });
    game.playerOne.play(card, { targets: [[]], destinations: ["battlefield:0"] });
    settle(game);
    expect(game.state.cards[card].zone).toBe("trash");
  });
});
