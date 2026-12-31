import { describe, expect, it } from "vitest";

import { quartermaster, runes, setup, settle } from "../testing/return-costs.ts";

describe("queues Treasure Trove", () => {
  it("queues Treasure Trove's leave-board trigger after returning it as payment", () => {
    const game = setup({
      hand: [quartermaster],
      runeDeck: [runes.chaos],
      board: [{ cardId: "ogn-186-298" }],
    });
    const payment = game.id("p1", "ogn-186-298"),
      played = game.id("p1", quartermaster);
    game.energy("p1", 3);
    game.playerOne.play(played, { costs: [[payment]] });
    expect(game.state.cards[played].zone).toBe("board");
    expect(game.state.cards[payment].zone).toBe("hand");
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.id).toBe(payment);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
  });
});
