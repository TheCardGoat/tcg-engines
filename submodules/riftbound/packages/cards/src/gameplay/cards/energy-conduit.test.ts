import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Energy Conduit", () => {
  it("exhausts to add one Energy immediately", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-098-298" }] } });
    const card = game.id("p1", "ogn-098-298"),
      before = game.state.players.p1.energy;
    game.playerOne.activate(card, 0);
    expect(game.state.players.p1.energy).toBe(before + 1);
    expect(game.state.cards[card].ready).toBe(false);
    expect(game.state.chain).toHaveLength(0);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0 });
  });
});
