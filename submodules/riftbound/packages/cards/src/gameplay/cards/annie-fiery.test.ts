import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, runes } from "../testing/proving-grounds.ts";

describe("adds Annie's", () => {
  it("adds Annie's damage bonus to each unit hit by Firestorm at the chosen battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-002-024"],
          board: [...runes(6, "ogn-007-298"), { cardId: "ogs-001-024" }],
        },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    game.energy("p1", 6);
    game.power("p1", "ogn-007-298");
    game.playerOne.play(game.id("p1", "ogs-002-024"), { targets: [["battlefield:0"]] });
    game.resolveChain();
    expect(game.state.cards[game.id("p2", "ogn-219-298", "trash")].zone).toBe("trash");
    expect(game.state.cards[game.id("p2", "ogn-049-298")].damage).toBe(4);
    expect(game.state.cards[game.id("p2", "ogn-088-298")].damage).toBe(0);
  });
});
