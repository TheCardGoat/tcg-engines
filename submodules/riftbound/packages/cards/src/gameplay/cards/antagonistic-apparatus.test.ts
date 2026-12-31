import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { apparatus, fury, setup, settle } from "../testing/radiance-entry.ts";

describe("Apparatus", () => {
  it("Apparatus and its three-Might Mech enter ready at the same location", () => {
    const g = setup();
    g.energy("p1", 6);
    g.power("p1", fury);
    const id = g.id("p1", apparatus, "hand");
    g.playerOne.play(id);
    settle(g);
    const mech = g.state.cards[g.id("p1", "token:mech", "board")];
    expect(g.state.cards[id].ready).toBe(true);
    expect(mech.ready).toBe(true);
    expect(mech.location).toBe(g.state.cards[id].location);
    expect(might(g.state, mech)).toBe(3);
  });
});
