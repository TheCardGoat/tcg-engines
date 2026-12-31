import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";
const runes = (n: number, cardId = "ogn-126-298") => Array.from({ length: n }, () => ({ cardId }));
const fields = ["ogn-280-298", "ogn-297-298"];

describe("Brazen Buccaneer", () => {
  it("discards another card for Buccaneer's discount and queues its discard trigger after entry", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-002-298", "ogn-182-298"],
          board: runes(4),
        },
      },
      fields,
    );
    const buccaneer = game.id("p1", "ogn-002-298");
    const scrap = game.id("p1", "ogn-182-298");
    game.energy("p1", 4);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: buccaneer });
    game.playerOne.expectFailure({ type: "play", card: buccaneer, costs: [[buccaneer]] });
    expect(game.state).toEqual(before);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({
        type: "play",
        card: buccaneer,
        costs: [[scrap]],
      }),
    );
    game.playerOne.play(buccaneer, { costs: [[scrap]] });
    expect(game.state.cards[buccaneer].zone).toBe("board");
    expect(game.state.cards[scrap].zone).toBe("trash");
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
