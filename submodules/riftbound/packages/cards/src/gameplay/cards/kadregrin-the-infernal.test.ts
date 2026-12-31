import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const kadregrin = "ogn-038-298";
const mighty = "ogn-088-298";
const small = "ogn-219-298";
const rune = "ogn-007-298";

describe("Kadregrin the Infernal", () => {
  it("draws for each friendly Mighty unit, including itself", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [kadregrin],
        deck: [small, small, small],
        board: [
          { cardId: mighty },
          { cardId: small },
          ...Array.from({ length: 11 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: mighty }] },
    });
    const cards = game.ids("p1", small, "deck");
    game.energy("p1", 9);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", kadregrin, "hand"));
    game.resolveChain();
    expect(cards.filter((id) => game.state.cards[id].zone === "hand")).toHaveLength(2);
    expect(cards.filter((id) => game.state.cards[id].zone === "deck")).toHaveLength(1);
  });
});
