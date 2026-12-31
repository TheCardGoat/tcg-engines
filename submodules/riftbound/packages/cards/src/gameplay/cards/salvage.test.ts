import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Salvage", () => {
  it("can kill a gear and draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-224-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-098-298" }] },
      },
      fields,
    );
    const gear = game.id("p2", "ogn-098-298", "board"),
      top = game.state.players.p1.deck[0];
    play(game, "ogn-224-298", [[gear]]);
    game.resolveChain();
    expect(game.state.cards[gear].zone).toBe("trash");
    expect(game.state.players.p1.hand).toEqual([top]);
  });
  it("Salvage may decline its kill, and always draws a card", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-224-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-224-298", [[]]);
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
