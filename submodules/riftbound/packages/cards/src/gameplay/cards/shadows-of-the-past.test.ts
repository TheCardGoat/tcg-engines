import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import {
  shadows,
  unit,
  small,
  gear,
  settle,
  setup,
  fund,
} from "../testing/vendetta-chaos-removal.ts";

describe("Shadows of the Past", () => {
  it.each([0, 1, 2])("returns %i chosen units to their respective owners' hands", (count) => {
    const g = setup();
    fund(g);
    const ids = [g.id("p1", unit, "trash"), g.id("p2", unit, "trash")].slice(0, count);
    const action = { type: "play" as const, card: g.id("p1", shadows, "hand"), targets: [ids] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    for (const id of ids) {
      expect(g.state.cards[id].zone).toBe("hand");
      expect(g.state.players[g.state.cards[id].owner].hand).toContain(id);
    }
    expect(g.state.players.p1.trash).toHaveLength(4 - (count > 0 ? 1 : 0));
    expect(g.state.players.p2.trash).toHaveLength(2 - (count > 1 ? 1 : 0));
  });
  it("rejects three choices, duplicate units, gear, and units outside trash atomically", () => {
    const g = setup();
    fund(g);
    const first = g.id("p1", unit, "trash"),
      second = g.id("p2", unit, "trash");
    for (const ids of [
      [first, second, g.id("p1", small, "trash")],
      [first, first],
      [g.id("p1", gear, "trash")],
      [g.id("p1", small, "board")],
    ]) {
      const before = g.state;
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", shadows, "hand"),
        targets: [ids],
      });
      expect(g.state).toEqual(before);
    }
  });
});
