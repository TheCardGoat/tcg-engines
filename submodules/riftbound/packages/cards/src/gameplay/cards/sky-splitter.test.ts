import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Sky Splitter", () => {
  it("discounts by the greatest friendly Might, then damages a battlefield unit", () => {
    const rune = "ogn-007-298",
      targetCard = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-014-298"],
          board: [
            ...Array.from({ length: 6 }, () => ({ cardId: rune })),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-044-298" },
          ],
        },
        p2: { board: [{ cardId: targetCard, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = game.id("p2", targetCard, "board"),
      card = game.id("p1", "ogn-014-298", "hand");
    game.energy("p1", 3);
    game.power("p1", rune);
    const action = { type: "play" as const, card, targets: [[target]] };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    game.resolveChain();
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[target].damage).toBe(5);
  });
});
