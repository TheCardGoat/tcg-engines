import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import { decree, chaos, gear, setup, settle, fund } from "../testing/vendetta-order-effects.ts";

describe("decree-of-unity", () => {
  it.each([chaos, gear])("kills an enemy Chaos card %s including multidomain units", (card) => {
    const g = setup(),
      id = g.id("p2", card, "board");
    fund(g);
    const action = { type: "play" as const, card: g.id("p1", decree, "hand"), targets: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[id].zone).toBe("trash");
  });
});
