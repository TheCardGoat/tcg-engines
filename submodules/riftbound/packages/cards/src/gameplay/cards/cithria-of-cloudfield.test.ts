import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Cithria", () => {
  it("Cithria ignores her own play and gear, then buffs for another unit", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-139-298", "ogn-040-298", "ogn-219-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-139-298");
    settle(game);
    const cithria = game.id("p1", "ogn-139-298");
    expect(game.state.cards[cithria].buff).toBe(0);
    play(game, "ogn-040-298");
    settle(game);
    expect(game.state.cards[cithria].buff).toBe(0);
    play(game, "ogn-219-298");
    settle(game);
    expect(game.state.cards[cithria].buff).toBe(1);
  });
});
