import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Lost to the Sands", () => {
  it.each(["damage", "gear"] as const)("resolves its %s mode", (mode) => {
    const rune = "ogn-007-298",
      unit = "ogn-088-298",
      gear = "ogn-098-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["rad-013-167"], board: Array.from({ length: 4 }, () => ({ cardId: rune })) },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: gear }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = game.id("p2", mode === "damage" ? unit : gear, "board");
    game.energy("p1", 3);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", "rad-013-167", "hand"), {
      modes: [mode === "damage" ? 0 : 1],
      targets: [[target]],
    });
    game.resolveChain();
    if (mode === "damage") expect(game.state.cards[target].damage).toBe(4);
    else expect(game.state.cards[target].zone).toBe("trash");
  });
});
