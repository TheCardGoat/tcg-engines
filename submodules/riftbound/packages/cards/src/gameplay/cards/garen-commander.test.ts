import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Garen, Commander", () => {
  it("strengthens another friendly unit while they share a location", () => {
    const card = "ogs-013-024",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-104-298"], board: [...resources(), { cardId: card }, { cardId: unit }] },
      },
      fields,
    );
    const garen = game.id("p1", card),
      ally = game.id("p1", unit, "board"),
      boosted = might(game.state, game.state.cards[ally]);
    play(game, "ogn-104-298", [[garen]]);
    settle(game);
    expect(game.state.cards[garen].zone).toBe("hand");
    expect(might(game.state, game.state.cards[ally])).toBe(boosted - 1);
  });
});
