import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Hand of Noxus", () => {
  it("can exhaust for Energy only after its controller plays a card", () => {
    const card = "ogn-253-298",
      game = new RiftboundTestEngine(
        { p1: { legend: card, hand: ["ogn-040-298"], board: resources() } },
        fields,
      );
    const legend = game.id("p1", card),
      action = { type: "activate" as const, card: legend, ability: 0 };
    game.playerOne.expectFailure(action);
    play(game, "ogn-040-298");
    settle(game);
    const before = game.state.players.p1.energy;
    game.act("p1", action);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.players.p1.energy).toBe(before + 1);
  });
});
