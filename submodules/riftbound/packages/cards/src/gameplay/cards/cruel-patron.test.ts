import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { runes, fields } from "../testing/costs.ts";

describe("Cruel Patron", () => {
  it("Cruel Patron requires a friendly unit and its death trigger resolves after entry", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-208-298"], board: [...runes(4), { cardId: "ogn-096-298" }] } },
      fields,
    );
    game.energy("p1", 4);
    const card = game.id("p1", "ogn-208-298"),
      victim = game.id("p1", "ogn-096-298");
    game.playerOne.expectFailure({ type: "play", card });
    game.playerOne.play(card, { costs: [[victim]] });
    expect(game.state.cards[card].zone).toBe("board");
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(0);
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
