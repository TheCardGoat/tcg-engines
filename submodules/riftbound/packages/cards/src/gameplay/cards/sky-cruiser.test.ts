import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import { sky, gear, unit, settle, setup } from "../testing/vendetta-ready-discard.ts";

describe("sky-cruiser", () => {
  it.each(["p1", "p2"] as const)(
    "discards gear and exhausts before dealing four to %s's battlefield unit",
    (player) => {
      const g = setup(),
        source = g.id("p1", sky, "board"),
        target = g.id(player, unit, "board"),
        cost = g.id("p1", gear, "hand");
      g.energy("p1", 1);
      const action = {
        type: "activate" as const,
        card: source,
        ability: 0,
        targets: [[target]],
        costs: [[cost]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.state.cards[cost].zone).toBe("trash");
      expect(g.state.cards[source].ready).toBe(false);
      expect(g.state.cards[target].zone).toBe("board");
      expect(g.state.players.p1.energy).toBe(0);
      settle(g);
      expect(g.state.cards[target].zone).toBe("trash");
    },
  );
});
