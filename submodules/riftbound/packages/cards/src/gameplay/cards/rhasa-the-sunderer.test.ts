import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const rhasa = "ogn-195-298";
const filler = "ogn-219-298";
const rune = "ogn-166-298";

describe("Rhasa the Sunderer", () => {
  it.each([0, 2])("reduces its Energy cost for %i cards in trash", (trashCount) => {
    const cost = 10 - trashCount;
    const game = new RiftboundTestEngine({
      p1: {
        hand: [rhasa],
        trash: Array(trashCount).fill(filler),
        board: Array.from({ length: 11 }, () => ({ cardId: rune })),
      },
    });
    const id = game.id("p1", rhasa, "hand");
    game.energy("p1", cost - 1);
    game.power("p1", rune);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.energy("p1", 1);
    game.playerOne.play(id);
    game.resolveChain();
    expect(game.state.cards[id].zone).toBe("board");
    expect(game.state.players.p1.energy).toBe(0);
  });
});
