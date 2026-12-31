import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { smith, resources, settle } from "../testing/high-note-mechsmith.ts";

describe("Industrious Mechsmith", () => {
  it("plays an exhausted 3 Might Mech at its entry location", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [smith], board: resources() } });
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", smith, "hand"));
    settle(g);
    const mech = g.id("p1", "token:mech", "board");
    expect(g.state.cards[mech]).toMatchObject({ ready: false, location: "p1:base" });
    expect(might(g.state, g.state.cards[mech])).toBe(3);
  });
});
