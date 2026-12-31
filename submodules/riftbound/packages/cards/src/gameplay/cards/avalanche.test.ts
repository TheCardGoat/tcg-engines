import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import {
  avalanche,
  unit,
  rune,
  resources,
  settle,
} from "../testing/radiance-avalanche-swarm-herd.ts";

describe("Avalanche", () => {
  it("damages units in both bases while leaving battlefield units and gear alone", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [avalanche],
          board: [
            ...resources(),
            { cardId: unit },
            { cardId: unit, location: "battlefield:0" },
            { cardId: "ven-t04" },
            { cardId: "ogn-090-298" },
          ],
        },
        p2: { board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const recruit = g.id("p1", "ven-t04", "board");
    g.energy("p1", 5);
    g.power("p1", rune, 2);
    g.playerOne.play(g.id("p1", avalanche, "hand"));
    settle(g);
    for (const player of ["p1", "p2"] as const)
      for (const id of g.ids(player, unit, "board"))
        expect(g.state.cards[id].damage).toBe(
          g.state.cards[id].location === `${player}:base` ? 3 : 0,
        );
    expect(g.state.cards[recruit].zone).toBe("removed");
    expect(g.state.cards[g.id("p1", "ogn-090-298", "board")].damage).toBe(0);
  });
});
