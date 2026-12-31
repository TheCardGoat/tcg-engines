import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const dropboarder = "sfd-072-221";
const gear = "ogn-163-298";
const rune = "ogn-089-298";

describe("Dropboarder", () => {
  it.each([
    [0, false],
    [1, false],
    [2, true],
  ])("enters ready with %i controlled gear: %s", (gearCount, ready) => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [dropboarder],
        board: [
          ...Array.from({ length: gearCount }, () => ({ cardId: gear })),
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
    });
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", dropboarder, "hand"));
    game.resolveChain();
    expect(game.state.cards[game.id("p1", dropboarder, "board")].ready).toBe(ready);
  });
});
