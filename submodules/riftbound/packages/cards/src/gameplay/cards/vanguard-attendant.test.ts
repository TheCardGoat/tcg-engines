import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const attendant = "ogs-016-024";
const rune = "ogn-214-298";

describe("Vanguard Attendant", () => {
  it("enters ready when played", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [attendant], board: Array.from({ length: 7 }, () => ({ cardId: rune })) },
    });
    game.energy("p1", 6);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", attendant, "hand"));
    game.resolveChain();
    expect(game.state.cards[game.id("p1", attendant, "board")].ready).toBe(true);
  });
});
