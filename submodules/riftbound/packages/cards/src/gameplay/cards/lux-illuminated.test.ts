import { describe, expect, it } from "vitest";

import { might, RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, runes } from "../testing/proving-grounds.ts";

describe("buffs Lux", () => {
  it("buffs Lux after an expensive spell resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runes(8), { cardId: "ogs-006-024" }], hand: ["ogs-022-024"] },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    game.energy("p1", 8);
    game.playerOne.play(game.id("p1", "ogs-022-024"), {
      targets: [[game.id("p2", "ogn-219-298", "board")]],
    });
    const lux = game.id("p1", "ogs-006-024");
    expect(might(game.state, game.state.cards[lux])).toBe(5);
    game.resolveChain();
    expect(might(game.state, game.state.cards[lux])).toBe(8);
  });
});
