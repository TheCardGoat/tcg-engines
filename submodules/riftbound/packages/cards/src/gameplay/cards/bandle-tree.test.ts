import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Bandle Tree", () => {
  it.each([false, true])("allows a second Hidden card only at Bandle Tree: %s", (tree) => {
    const rune = "ogn-166-298",
      unit = "ogn-219-298",
      first = "ogn-168-298",
      second = "ogn-057-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [first, second],
          board: [{ cardId: rune }, { cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
      },
      [tree ? "ogn-278-298" : "ogn-280-298", "ogn-280-298"],
    );
    game.power("p1", rune, 2);
    game.playerOne.hide(game.id("p1", first), "battlefield:0");
    const action = {
      type: "hide" as const,
      card: game.id("p1", second),
      location: "battlefield:0" as const,
    };
    expect(game.attempt("p1", action).ok).toBe(tree);
    if (tree) {
      game.act("p1", action);
      expect(game.state.cards[action.card].zone).toBe("hidden");
    }
  });
});
