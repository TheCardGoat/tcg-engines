import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Blind Monk", () => {
  it("pays Energy and exhausts to buff a friendly unit", () => {
    const card = "ogn-257-298",
      unit = "ogn-219-298",
      rune = "ogn-126-298";
    const game = new RiftboundTestEngine(
      { p1: { legend: card, board: [{ cardId: rune }, { cardId: unit }] } },
      fields,
    );
    const legend = game.id("p1", card),
      target = game.id("p1", unit),
      action = { type: "activate" as const, card: legend, ability: 0, targets: [[target]] };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.cards[target].buff).toBe(1);
  });
});
