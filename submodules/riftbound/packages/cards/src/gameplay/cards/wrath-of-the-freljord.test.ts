import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { wrath, unit, resources, settle } from "../testing/radiance-body-units.ts";

describe("Wrath of the Freljord", () => {
  it("enters ready and has ten Might while defending", () => {
    const g = new RiftboundTestEngine(
      { p1: { hand: [wrath], board: resources() }, p2: { board: [{ cardId: unit }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.energy("p1", 9);
    g.playerOne.play(g.id("p1", wrath, "hand"));
    const id = g.id("p1", wrath, "board");
    expect(g.state.cards[id].ready).toBe(true);
    expect(might(g.state, g.state.cards[id])).toBe(7);
    g.playerOne.move([id], "battlefield:0");
    g.pass();
    g.pass();
    settle(g);
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(10);
  });
});
