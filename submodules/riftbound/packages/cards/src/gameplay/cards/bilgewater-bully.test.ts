import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("spending Bilgewater", () => {
  it("spending Bilgewater Bully's buff removes its permission to move between battlefields", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-146-298"],
          board: [{ cardId: "ogn-125-298", buff: 1, location: "battlefield:0" }],
        },
      },
      ["ogn-280-298", "ogn-294-298"],
    );
    const unit = game.id("p1", "ogn-125-298");
    const move = { type: "move" as const, cards: [unit], destination: "battlefield:1" as const };
    expect(game.attempt("p1", move).ok).toBe(true);
    game.playerOne.play(game.id("p1", "ogn-146-298", "hand"), {
      targets: [[unit]],
      costs: [[unit]],
    });
    game.resolveChain();
    expect(game.state.cards[unit].ready).toBe(true);
    game.playerOne.expectFailure(move);
  });
});
