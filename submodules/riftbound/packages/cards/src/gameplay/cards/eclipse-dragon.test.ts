import { expectAccelerate } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { dragon, setup, settle, attack } from "../testing/vendetta-fury-triggers.ts";

describe("eclipse-dragon", () => {
  it.each([0, 4, 5])("Eclipse Dragon draws on movement with %i runes", (count) => {
    const game = setup(dragon, count),
      hand = game.state.players.p1.hand.length;
    attack(game, dragon);
    settle(game);
    expect(game.state.players.p1.hand.length).toBe(hand + Number(count <= 4));
  });
  it("can pay Accelerate to enter ready", () => expectAccelerate("ven-016-166", 8));
});
