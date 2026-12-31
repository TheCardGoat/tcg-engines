import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { nova, unit, rune, resources, settle } from "../testing/radiance-mind-dynamics.ts";

describe("Supernova", () => {
  it("deals ten and draws two", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [nova], board: resources() },
      p2: { board: [{ cardId: unit }] },
    });
    const target = g.id("p2", unit, "board");
    g.energy("p1", 9);
    g.power("p1", rune, 1);
    g.playerOne.play(g.id("p1", nova, "hand"), { targets: [[target]] });
    settle(g);
    expect(g.state.cards[target].zone).toBe("trash");
    expect(g.state.players.p1.hand).toHaveLength(2);
  });
});
