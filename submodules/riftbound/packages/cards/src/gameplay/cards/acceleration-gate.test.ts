import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import { gate, unit, gear, rune, setup, settle, fund } from "../testing/vendetta-mind-effects.ts";

describe("readies four mixed", () => {
  it("readies four mixed permanents of either player and survives serialization", () => {
    const g = setup();
    fund(g, 3);
    const ids = [
      g.id("p1", unit, "board"),
      g.id("p1", gear, "board"),
      g.id("p2", rune, "board"),
      g.id("p2", unit, "board"),
    ];
    const action = { type: "play" as const, card: g.id("p1", gate, "hand"), targets: [ids] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    for (const id of ids) expect(g.state.cards[id].ready).toBe(true);
    expect(g.state.cards[g.id("p2", gear, "board")].ready).toBe(false);
  });
});
