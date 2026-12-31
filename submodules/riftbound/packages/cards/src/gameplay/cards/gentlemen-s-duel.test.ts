import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, runes } from "../testing/proving-grounds.ts";

describe("modifies Might", () => {
  it("modifies Might before both units deal damage in Gentlemen's Duel", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runes(6), { cardId: "ogn-135-298" }], hand: ["ogs-008-024"] },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    game.energy("p1", 6);
    game.power("p1", "ogn-126-298");
    const friendly = game.id("p1", "ogn-135-298"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.play(game.id("p1", "ogs-008-024"), { targets: [[friendly], [enemy]] });
    game.resolveChain();
    expect(game.state.cards[friendly].zone).toBe("trash");
    expect(game.state.cards[enemy]).toMatchObject({ zone: "board", damage: 6 });
  });
});
