import { describe, expect, it } from "vitest";

import { might, keyword } from "../../../../engine/src/index.ts";

import { unit, big, id, setup, settle, end, play } from "../testing/unleashed-combat-utility.ts";

describe("Vault Breaker", () => {
  it("lets a unit move between battlefields and gives it Assault in combat", () => {
    const game = setup(
      { hand: [id(10)], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const target = game.id("p1", unit, "board");
    game.playerOne.expectFailure({ type: "move", cards: [target], destination: "battlefield:1" });
    play(game, id(10), { targets: [[target]] });
    game.playerOne.move([target], "battlefield:1");
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:1");
    expect(might(game.state, game.state.cards[target])).toBe(6);
  });
  it("Vault Breaker can grant an enemy temporary Assault and Ganking", () => {
    const game = setup({ hand: [id(10)] }, { board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    play(game, id(10), { targets: [[target]] });
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(2);
    expect(keyword(game.state, game.state.cards[target], "ganking")).toBe(1);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    end(game);
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(0);
    expect(keyword(game.state, game.state.cards[target], "ganking")).toBe(0);
  });
});
