import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const direwing = "sfd-094-221";
const dragon = "ogn-001-298";
const nonDragon = "ogn-219-298";
const rune = "ogn-126-298";

describe("Direwing", () => {
  it.each([
    [dragon, true],
    [nonDragon, false],
  ])("enters ready with companion %s: %s", (companion, ready) => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [direwing],
        board: [{ cardId: companion }, ...Array.from({ length: 7 }, () => ({ cardId: rune }))],
      },
    });
    game.energy("p1", 7);
    game.playerOne.play(game.id("p1", direwing, "hand"));
    game.resolveChain();
    expect(game.state.cards[game.id("p1", direwing, "board")].ready).toBe(ready);
  });
});
