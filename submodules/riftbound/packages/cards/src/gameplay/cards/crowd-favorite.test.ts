import { describe, expect, it } from "vitest";
import { setup, settle, crowd } from "../testing/xp-level.ts";
describe("crowd-favorite", () => {
  it("spends XP to gain a buff counter", () => {
    const game = setup({ xp: 2, board: [{ cardId: crowd }] }),
      id = game.id("p1", crowd);
    game.playerOne.activate(id, 0);
    expect(game.state.players.p1.xp).toBe(0);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
});
