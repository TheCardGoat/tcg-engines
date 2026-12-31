import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Rebuke", () => {
  it("returns a unit at a battlefield to its owner's hand", () => {
    const card = "ogn-172-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: resources() },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", unit);
    play(game, card, [[target]]);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ zone: "hand", owner: "p2" });
    expect(game.state.players.p2.hand).toContain(target);
  });
});
