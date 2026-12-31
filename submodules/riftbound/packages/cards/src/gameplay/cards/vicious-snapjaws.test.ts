import { describe, expect, it } from "vitest";

import { snapjaws, unit, kill, setup, settle } from "../testing/xp-level.ts";

describe("Vicious Snapjaws", () => {
  it("Vicious Snapjaws gains XP for another friendly unit dying", () => {
    const game = setup({ hand: [kill], board: [{ cardId: snapjaws }, { cardId: unit }] });
    game.playerOne.play(game.id("p1", kill), { targets: [[game.id("p1", unit)]] });
    settle(game);
    expect(game.state.players.p1.xp).toBe(1);
  });
});
