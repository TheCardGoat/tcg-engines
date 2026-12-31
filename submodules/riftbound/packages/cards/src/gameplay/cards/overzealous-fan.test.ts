import { describe, expect, it } from "vitest";

import { fan, unit, setup, settle, choose } from "../testing/spiritforged-movement.ts";

describe("kills itself as a cost", () => {
  it("kills itself as a cost and moves only the chosen attacker", () => {
    const game = setup(
      { board: [{ cardId: unit }, { cardId: unit }] },
      {
        board: [
          { cardId: fan, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const attackers = game.ids("p1", unit, "board"),
      id = game.id("p2", fan);
    game.playerOne.move(attackers, "battlefield:0");
    settle(game);
    choose(game, [[attackers[0]]], "p2", [[id]]);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.cards[attackers[0]].location).toBe("battlefield:0");
    settle(game);
    expect(game.state.cards[attackers[0]].location).toBe("p1:base");
    expect(game.state.cards[attackers[1]].location).toBe("battlefield:0");
  });
});
