import { describe, expect, it } from "vitest";

import { expectAccelerate } from "../testing/keywords.ts";
import { root, setup, settle, conquer } from "../testing/xp-level.ts";

describe("Mister Root", () => {
  it("can pay the Accelerate cost to enter ready", () => {
    expectAccelerate(root, 2, "ogn-166-298");
  });
  it("Mister Root gains two for moving to a battlefield, but not for returning to base", () => {
    const game = setup({ hand: ["ogs-011-024"], board: [{ cardId: root }] });
    conquer(game, root);
    expect(game.state.players.p1.xp).toBe(2);
    const id = game.id("p1", root);
    game.playerOne.play(game.id("p1", "ogs-011-024"), { targets: [[id]] });
    settle(game);
    expect(game.state.players.p1.xp).toBe(2);
  });
});
