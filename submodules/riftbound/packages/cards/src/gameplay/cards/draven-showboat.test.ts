import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

describe("Draven, Showboat", () => {
  it("gains Might when its controller scores a point by conquering", () => {
    const card = "ogn-028-298";
    const game = new RiftboundTestEngine({ p1: { points: 1, board: [{ cardId: card }] } }, [
      "ogn-280-298",
      "ogn-297-298",
    ]);
    const draven = game.id("p1", card, "board"),
      before = might(game.state, game.state.cards[draven]);
    game.playerOne.move([draven], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.players.p1.points).toBe(2);
    expect(might(game.state, game.state.cards[draven])).toBe(before + 1);
  });
});
