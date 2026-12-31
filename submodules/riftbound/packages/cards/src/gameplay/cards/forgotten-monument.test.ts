import { describe, expect, it } from "vitest";

import { monument, kaisa, setup, conquer, draws } from "../testing/spiritforged-scoring.ts";

describe("gives control without", () => {
  it("gives control without conquer points, history, or conquer triggers", () => {
    const game = setup({ board: [{ cardId: kaisa }] }, {}, monument);
    conquer(game, game.id("p1", kaisa));
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.players.p1.scored).toEqual([]);
    expect(game.state.players.p1.conqueredThisTurn ?? []).toEqual([]);
    expect(draws(game)).toBe(0);
    expect(game.state.events.some((e) => e.type === "conquer")).toBe(false);
  });
});
