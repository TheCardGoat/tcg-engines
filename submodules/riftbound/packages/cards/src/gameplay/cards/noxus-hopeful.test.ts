import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Noxus Hopeful", () => {
  it("costs two less after another card is played that turn", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-012-298", "ogn-058-298"],
        board: [...Array.from({ length: 10 }, () => ({ cardId: "ogn-126-298" })), { cardId: unit }],
      },
    });
    const hopeful = game.id("p1", "ogn-012-298", "hand");
    game.energy("p1", 2);
    game.playerOne.expectFailure({ type: "play", card: hopeful });
    game.playerOne.play(game.id("p1", "ogn-058-298", "hand"), {
      targets: [[game.id("p1", unit, "board")]],
    });
    game.resolveChain();
    game.energy("p1", 2);
    game.playerOne.play(hopeful);
    game.resolveChain();
    expect(game.state.cards[hopeful].zone).toBe("board");
    expect(game.state.players.p1.energy).toBe(0);
  });
});
