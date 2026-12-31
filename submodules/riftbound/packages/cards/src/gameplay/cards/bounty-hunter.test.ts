import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Bounty Hunter", () => {
  it("exhausts to give a unit Ganking so it can move between battlefields", () => {
    const card = "ogn-267-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { legend: card, board: [{ cardId: unit, location: "battlefield:0" }] } },
      fields,
    );
    const legend = game.id("p1", card),
      target = game.id("p1", unit),
      move = { type: "move" as const, cards: [target], destination: "battlefield:1" as const };
    game.playerOne.expectFailure(move);
    game.playerOne.activate(legend, 0, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[legend].ready).toBe(false);
    game.act("p1", move);
    expect(game.state.cards[target].location).toBe("battlefield:1");
  });
});
