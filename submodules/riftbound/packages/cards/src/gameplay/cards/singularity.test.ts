import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Singularity", () => {
  it.each([0, 1, 2])("deals six damage to each of %i chosen units", (count) => {
    const rune = "ogn-089-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-105-298"], board: Array.from({ length: 8 }, () => ({ cardId: rune })) },
      p2: { board: [{ cardId: unit }, { cardId: unit }, { cardId: unit }] },
    });
    const targets = game.ids("p2", unit, "board");
    game.energy("p1", 6);
    game.power("p1", rune, 2);
    const card = game.id("p1", "ogn-105-298", "hand");
    game.playerOne.expectFailure({ type: "play", card, targets: [targets] });
    game.playerOne.play(card, { targets: [targets.slice(0, count)] });
    game.resolveChain();
    for (const [i, target] of targets.entries())
      expect(game.state.cards[target].damage).toBe(i < count ? 6 : 0);
  });
});
