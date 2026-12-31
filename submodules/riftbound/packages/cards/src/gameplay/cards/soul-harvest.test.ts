import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const harvest = "unl-159-219";
const small = "ogn-044-298";
const big = "ogn-219-298";
const rune = "ogn-214-298";

describe("Soul Harvest", () => {
  it("kills a unit with at most 3 Might at a battlefield", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [harvest], board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
      p2: {
        board: [
          { cardId: small },
          { cardId: small, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    });
    const [atBase, atBattlefield] = game.ids("p2", small, "board");
    const larger = game.id("p2", big, "board");
    game.energy("p1", 2);
    game.power("p1", rune);
    const card = game.id("p1", harvest, "hand");
    for (const invalid of [atBase, larger]) {
      game.playerOne.expectFailure({ type: "play", card, targets: [[invalid]] });
    }
    game.playerOne.play(card, { targets: [[atBattlefield]] });
    game.resolveChain();
    expect(game.state.cards[atBattlefield].zone).toBe("trash");
    expect(game.state.cards[atBase].zone).toBe("board");
    expect(game.state.cards[larger].zone).toBe("board");
  });
});
