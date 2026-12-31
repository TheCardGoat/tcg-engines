import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import { rush, deck, setup, settle } from "../testing/vendetta-deck-selection.ts";

describe("Lightning Rush", () => {
  it.each([false, true])(
    "draws a chosen card and trashes only the inspected remainder (Flow=%s)",
    (flow) => {
      const { g, original } = setup(rush, deck, flow);
      const action = { type: "chooseCards" as const, cards: [original[1]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.players.p1.hand).toEqual([original[1]]);
      expect(g.state.players.p1.deck).toEqual(original.slice(3));
      for (const id of [original[0], original[2]]) expect(g.state.cards[id].zone).toBe("trash");
      expect(g.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
      expect(g.state.events.some((e) => e.type === "discarded" || e.type === "burnout")).toBe(
        false,
      );
      expect(g.id("p1", rush, flow ? "banished" : "trash")).toBeTruthy();
    },
  );
});
