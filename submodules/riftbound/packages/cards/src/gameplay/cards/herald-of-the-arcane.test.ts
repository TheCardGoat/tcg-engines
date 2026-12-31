import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Herald of the Arcane", () => {
  it("pays Energy and exhausts to play a Recruit", () => {
    const card = "ogn-265-298",
      rune = "ogn-089-298",
      recruit = "ogn-271-298";
    const game = new RiftboundTestEngine(
      { p1: { legend: card, board: [{ cardId: rune }] } },
      fields,
    );
    const legend = game.id("p1", card),
      action = { type: "activate" as const, card: legend, ability: 0 };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    settle(game);
    game.playerOne.chooseLocation("p1:base");
    settle(game);
    expect(game.state.cards[legend].ready).toBe(false);
    const tokens = game.ids("p1", recruit, "board");
    expect(tokens).toHaveLength(1);
    expect(game.state.cards[tokens[0]].location).toBe("p1:base");
  });
});
