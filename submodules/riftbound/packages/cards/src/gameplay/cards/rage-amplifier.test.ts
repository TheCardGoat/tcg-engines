import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import {
  amp,
  formula,
  brittle,
  unit,
  fury,
  setup,
  settle,
  empowerGear,
} from "../testing/empowered-passives.ts";

describe("Rage Amplifier", () => {
  it("falls back to +1 when Barbara disempowers it", () => {
    const barbara = "ven-037-166";
    const g = setup(
        { hand: [barbara], board: [{ cardId: formula }] },
        { board: [{ cardId: amp }, { cardId: unit }] },
      ),
      id = g.id("p2", amp, "board"),
      target = g.id("p2", unit, "board");
    empowerGear(g, id);
    expect(might(g.state, g.state.cards[target])).toBe(6);
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", barbara, "hand"));
    g.playerOne.chooseTargets([[id]]);
    settle(g);
    expect(g.state.cards[id]).toMatchObject({ zone: "board", empowered: false });
    expect(might(g.state, g.state.cards[target])).toBe(5);
  });
  it("raises friendly units everywhere from +1 to +2 without helping enemies", () => {
    const g = setup(
        { board: [{ cardId: amp }, { cardId: unit }, { cardId: unit, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      ),
      id = g.id("p1", amp, "board");
    for (const target of g.ids("p1", unit, "board"))
      expect(might(g.state, g.state.cards[target])).toBe(5);
    g.energy("p1", 6);
    g.power("p1", fury);
    g.playerOne.activate(id, 0);
    settle(g);
    for (const target of g.ids("p1", unit, "board"))
      expect(might(g.state, g.state.cards[target])).toBe(6);
    expect(might(g.state, g.state.cards[g.id("p2", unit, "board")])).toBe(4);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("combines independent unempowered and empowered copies", () => {
    const g = setup({
        board: [{ cardId: amp }, { cardId: amp }, { cardId: formula }, { cardId: unit }],
      }),
      target = g.id("p1", unit, "board");
    expect(might(g.state, g.state.cards[target])).toBe(6);
    empowerGear(g, g.id("p1", amp, "board"));
    expect(might(g.state, g.state.cards[target])).toBe(7);
  });
  it("removes the whole bonus when the empowered gear leaves", () => {
    const g = setup({
        hand: [brittle],
        board: [{ cardId: amp }, { cardId: formula }, { cardId: unit }],
      }),
      id = g.id("p1", amp, "board"),
      target = g.id("p1", unit, "board");
    empowerGear(g, id);
    g.energy("p1", 2);
    g.power("p1", fury);
    g.playerOne.play(g.id("p1", brittle, "hand"), { targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].zone).toBe("trash");
    expect(might(g.state, g.state.cards[target])).toBe(4);
  });
});
