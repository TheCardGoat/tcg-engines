import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/choices.ts";

describe("Invert Timelines", () => {
  it("Invert Timelines discards both hands before drawing and finalizes discard triggers afterward", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-201-298", "ogn-182-298"], board: resources() },
        p2: { hand: ["ogn-049-298", "ogn-219-298"] },
      },
      fields,
    );
    const scrap = game.id("p1", "ogn-182-298", "hand");
    const enemyHand = game.state.players.p2.hand;
    fund(game, "ogn-201-298");
    game.playerOne.play(game.id("p1", "ogn-201-298"));
    game.pass();
    game.pass();
    expect(game.state.players.p1.hand).toHaveLength(4);
    expect(game.state.players.p2.hand).toHaveLength(4);
    expect(game.state.cards[scrap].zone).toBe("trash");
    for (const id of enemyHand) expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(5);
  });
});
