import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const kog = "ogn-190-298";
const large = "ogn-088-298";
const vengeance = "ogn-229-298";
const rune = "ogn-214-298";

describe("Kog'Maw, Caustic", () => {
  it("deals 4 damage to units at its battlefield when it dies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [vengeance],
          board: [
            { cardId: kog, location: "battlefield:0" },
            { cardId: large, location: "battlefield:0" },
            { cardId: large },
            ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          ],
        },
        p2: { board: [{ cardId: large, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = game.id("p1", kog, "board");
    const [sameField, atBase] = game.ids("p1", large, "board");
    const otherField = game.id("p2", large, "board");
    game.energy("p1", 4);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[source]] });
    game.resolveChain();
    expect(game.state.cards[source].zone).toBe("trash");
    expect(game.state.cards[sameField].damage).toBe(4);
    expect(game.state.cards[atBase].damage ?? 0).toBe(0);
    expect(game.state.cards[otherField].damage ?? 0).toBe(0);
  });
});
