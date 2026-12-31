import { describe, expect, it } from "vitest";

import { ornn, unit, blade, setup } from "../testing/forge-battlefields.ts";

describe("reduces only the first", () => {
  it("reduces only the first gear, with failed plays preserving eligibility", () => {
    const game = setup(ornn, {
      hand: [blade, blade],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", blade, "hand");
    game.playerOne.expectFailure({ type: "play", card: id });
    game.energy("p1", 1);
    game.playerOne.play(id);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.nonTokenGearPlayedThisTurn).toBe(1);
    const second = game.id("p1", blade, "hand");
    game.energy("p1", 1);
    game.playerOne.expectFailure({ type: "play", card: second });
    game.energy("p1", 1);
    game.playerOne.play(second);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.nonTokenGearPlayedThisTurn).toBe(2);
  });
});
