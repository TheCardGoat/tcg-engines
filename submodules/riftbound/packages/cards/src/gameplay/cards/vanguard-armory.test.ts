import { describe, expect, it } from "vitest";

import { card, unit, recruit, setup, settle } from "../testing/spiritforged-utility.ts";

describe("Vanguard Armory", () => {
  it("Vanguard Armory plays three exhausted Recruits at separately chosen friendly locations", () => {
    const game = setup({
      board: [
        { cardId: card(168) },
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const id = game.id("p1", card(168));
    game.playerOne.activate(id, 0);
    expect(game.state.cards[id].ready).toBe(false);
    settle(game);
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const) {
      expect(game.state.prompt?.type).toBe("token");
      game.playerOne.chooseLocation(location);
    }
    settle(game);
    const tokens = game.ids("p1", recruit).map((id) => game.state.cards[id]);
    expect(tokens.map((c) => c.location)).toEqual(["p1:base", "battlefield:0", "battlefield:1"]);
    expect(tokens.every((c) => !c.ready)).toBe(true);
  });
  it("Vanguard Armory rejects enemy battlefields without losing a token choice", () => {
    const game = setup(
      { board: [{ cardId: card(168) }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.activate(game.id("p1", card(168)), 0);
    settle(game);
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    expect(game.state).toEqual(before);
    for (let i = 0; i < 3; i++) game.playerOne.chooseLocation("p1:base");
    expect(game.ids("p1", recruit)).toHaveLength(3);
  });
});
