import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";

import { tusk, small, unit, setup, settle, fight } from "../testing/xp-abilities.ts";

describe("Megatusk", () => {
  it("spends XP to grant Ganking to its current friendly units here for the turn", () => {
    const game = setup({
      xp: 3,
      board: [
        { cardId: tusk, location: "battlefield:0" },
        { cardId: small, location: "battlefield:0" },
        { cardId: unit },
      ],
    });
    const id = game.id("p1", tusk);
    game.playerOne.activate(id, 0);
    settle(game);
    expect(game.state.players.p1.xp).toBe(0);
    for (const target of [id, game.id("p1", small)])
      expect(keyword(game.state, game.state.cards[target], "ganking")).toBe(1);
    expect(keyword(game.state, game.state.cards[game.id("p1", unit, "board")], "ganking")).toBe(0);
    game.playerOne.move([game.id("p1", small)], "battlefield:1");
    fight(game);
    game.playerOne.endTurn();
    settle(game);
    expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(0);
  });
  it("rejects spending more XP than available", () => {
    const game = setup({ xp: 2, board: [{ cardId: tusk }] });
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", tusk), ability: 0 });
  });
});
