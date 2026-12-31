import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { clone, zed, unit, fury, settle } from "../testing/shadow-clone.ts";

describe("zed-from-the-shadows", () => {
  it.each([false, true])("Zed creates a Clone only when its discard was paid: %s", (paid) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [zed, unit], board: Array.from({ length: 6 }, () => ({ cardId: fury })) },
    });
    g.energy("p1", 4);
    g.power("p1", fury);
    const discard = g.id("p1", unit, "hand"),
      action = {
        type: "play" as const,
        card: g.id("p1", zed, "hand"),
        costs: [paid ? [discard] : []],
      };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.ids("p1", clone, "board")).toHaveLength(paid ? 1 : 0);
    expect(g.state.cards[discard].zone).toBe(paid ? "trash" : "hand");
    if (paid) {
      const token = g.state.cards[g.id("p1", clone, "board")];
      expect(token).toMatchObject({ ready: false, location: "p1:base" });
      expect(might(g.state, token)).toBe(0);
    }
  });
});
