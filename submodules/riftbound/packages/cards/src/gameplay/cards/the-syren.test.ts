import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("The Syren", () => {
  it("pays one Energy and exhausts to move a friendly unit to base", () => {
    const card = "ogn-184-298",
      unit = "ogn-219-298",
      rune = "ogn-126-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: card }, { cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const syren = game.id("p1", card),
      target = game.id("p1", unit);
    const action = { type: "activate" as const, card: syren, ability: 0, targets: [[target]] };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[syren].ready).toBe(false);
    expect(game.state.cards[target].location).toBe("p1:base");
  });
});
