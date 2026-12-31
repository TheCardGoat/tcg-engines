import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import {
  graves,
  unit,
  big,
  resources,
  settle,
  combat,
} from "../testing/radiance-goatherd-cataclysm-graves.ts";

describe("Graves, Blasting Through", () => {
  it("uses current Might to damage all local enemies and contributes no combat damage", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: ["rad-032-167"], board: [...resources(), { cardId: graves }] },
        p2: {
          board: [
            { cardId: big, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", graves, "board"),
      target = g.id("p2", big, "board");
    g.playerOne.move([id], "battlefield:0");
    if (g.state.priority !== "p1") g.pass();
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", "rad-032-167", "hand"), { targets: [[id], []] });
    settle(g);
    expect(g.state.cards[target].damage).toBe(6);
    expect(might(g.state, g.state.cards[id])).toBe(6);
    const distant = g.ids("p2", unit, "board");
    expect(distant).toHaveLength(1);
    expect(g.state.cards[distant[0]].damage).toBe(0);
    combat(g);
    expect(g.state.cards[target].zone).toBe("board");
    expect(g.state.cards[id].zone).toBe("trash");
  });
  it("also triggers when defending", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: big }] },
          p2: { board: [{ cardId: graves, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      target = g.id("p1", big, "board");
    g.playerOne.move([target], "battlefield:0");
    settle(g);
    expect(g.state.cards[target].damage).toBe(4);
  });
});
