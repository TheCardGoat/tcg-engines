import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { peddler, unit, settle } from "../testing/radiance-mind-support.ts";

describe("Trinket Peddler", () => {
  it("gives a local enemy -1 Might on attack", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: peddler }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p2", unit, "board");
    g.playerOne.move([g.id("p1", peddler, "board")], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(3);
  });
});
