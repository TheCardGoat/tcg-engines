import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Sprite", () => {
  it("dies at its controller's next Beginning Phase", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-274-298" }] } });
    const token = game.id("p1", "ogn-274-298", "board");
    game.playerOne.endTurn();
    expect(game.state.cards[token].zone).toBe("board");
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.state.cards[token].zone).toBe("removed");
  });
});
