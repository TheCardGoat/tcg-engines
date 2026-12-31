import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import {
  anthem,
  unit,
  small,
  resources,
  settle,
  fund,
} from "../testing/radiance-royal-heir-anthem-fallen.ts";

describe("Raucous Anthem", () => {
  it("readies and strengthens friendly units across locations until turn end", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [anthem],
          board: [
            ...resources(),
            { cardId: unit, ready: false },
            { cardId: small, ready: false, location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: unit, ready: false }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    fund(g, anthem);
    g.playerOne.play(g.id("p1", anthem, "hand"));
    settle(g);
    const base = g.id("p1", unit),
      field = g.id("p1", small),
      enemy = g.id("p2", unit);
    expect(g.state.cards[base].ready).toBe(true);
    expect(g.state.cards[field].ready).toBe(true);
    expect(might(g.state, g.state.cards[base])).toBe(7);
    expect(might(g.state, g.state.cards[field])).toBe(6);
    expect(g.state.cards[enemy].ready).toBe(false);
    expect(might(g.state, g.state.cards[enemy])).toBe(4);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[base])).toBe(4);
    expect(might(g.state, g.state.cards[field])).toBe(3);
  });
});
