import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, might } from "../../../../engine/src/index.ts";
import { ntofo, unit, resources, settle } from "../testing/radiance-body-support.ts";

describe("Nazuman Ntofo", () => {
  it("equips for one Energy and grants Shield 2 only while attached", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [...resources(), { cardId: ntofo }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const host = g.id("p1", unit, "board"),
      gear = g.id("p1", ntofo, "board");
    expect(keyword(g.state, g.state.cards[host], "shield")).toBe(0);
    g.energy("p1", 1);
    g.playerOne.activate(gear, 0, { targets: [[host]] });
    settle(g);
    expect(keyword(g.state, g.state.cards[host], "shield")).toBe(2);
    expect(might(g.state, g.state.cards[host])).toBe(4);
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    settle(g);
    expect(might(g.state, g.state.cards[host])).toBe(6);
  });
});
