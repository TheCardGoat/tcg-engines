import { describe, expect, it } from "vitest";

import {
  researchers,
  brittle,
  dredge,
  frigid,
  unit,
  gear,
  paws,
  fury,
  setup,
  settle,
  empower,
} from "../testing/empowered-spell-costs.ts";

describe("Applied Researchers", () => {
  it.each([false, true])("discounts only while Empowered (%s)", (active) => {
    const g = setup({ hand: [brittle], board: [{ cardId: researchers }, { cardId: gear }] }),
      id = g.id("p1", researchers, "board");
    if (active) empower(g, id);
    g.energy("p1", active ? 1 : 2);
    if (!active) g.power("p1", fury);
    g.playerOne.play(g.id("p1", brittle, "hand"), { targets: [[g.id("p1", gear, "board")]] });
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.cards[g.id("p1", gear, "trash")].zone).toBe("trash");
  });
  it.each([1, 2, 3])("keeps the one-Energy floor with %i copies", (count) => {
    const g = setup({
      hand: [dredge],
      board: Array.from({ length: count }, () => ({ cardId: researchers })),
    });
    for (const id of g.ids("p1", researchers, "board")) empower(g, id);
    const action = { type: "play" as const, card: g.id("p1", dredge, "hand") };
    g.playerOne.expectFailure(action);
    g.energy("p1", 1);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("discounts the total Repeat cost only once", () => {
    const g = setup({ hand: [frigid], board: [{ cardId: researchers }, { cardId: unit }] }),
      target = g.id("p1", unit, "board");
    empower(g, g.id("p1", researchers, "board"));
    g.energy("p1", 3);
    g.playerOne.play(g.id("p1", frigid, "hand"), { repeat: [0], targets: [[target], [target]] });
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("uses an excess Power discount against Deflect", () => {
    const g = setup(
      { hand: [frigid], board: [{ cardId: researchers }] },
      { board: [{ cardId: paws }] },
    );
    empower(g, g.id("p1", researchers, "board"));
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", frigid, "hand"), { targets: [[g.id("p2", paws, "board")]] });
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("does not discount unit plays", () => {
    const g = setup({ hand: [unit], board: [{ cardId: researchers }] });
    empower(g, g.id("p1", researchers, "board"));
    g.energy("p1", 2);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", unit, "hand") });
  });
});
