import { describe, expect, it } from "vitest";
import { setup, settle, protector } from "../testing/xp-level.ts";
describe("enthralling-protector", () => {
  it("spends XP to gain a buff counter", () => {
    const game = setup({ xp: 2, board: [{ cardId: protector }] }),
      id = game.id("p1", protector);
    game.playerOne.activate(id, 0);
    expect(game.state.players.p1.xp).toBe(0);
    settle(game);
    expect(game.state.cards[id].buff).toBe(1);
  });
});
