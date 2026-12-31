import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Thermo Beam", () => {
  it("kills both players' gear and leaves their units in play", () => {
    const rune = "ogn-007-298",
      gear = "ogn-098-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-022-298"],
        board: [
          ...Array.from({ length: 7 }, () => ({ cardId: rune })),
          { cardId: gear },
          { cardId: unit },
        ],
      },
      p2: { board: [{ cardId: gear }, { cardId: unit }] },
    });
    const gears = [game.id("p1", gear, "board"), game.id("p2", gear, "board")];
    const units = [game.id("p1", unit, "board"), game.id("p2", unit, "board")];
    game.energy("p1", 5);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", "ogn-022-298", "hand"));
    game.resolveChain();
    for (const id of gears) expect(game.state.cards[id].zone).toBe("trash");
    for (const id of units) expect(game.state.cards[id].zone).toBe("board");
  });
});
