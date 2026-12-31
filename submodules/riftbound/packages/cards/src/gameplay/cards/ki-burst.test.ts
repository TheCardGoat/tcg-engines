import { describe, expect, it } from "vitest";

import { burst, unit, setup, settle } from "../testing/radiance-calm-spells.ts";

describe("Ki Burst", () => {
  it.each(["p1", "p2"] as const)(
    "Ki Burst exhausts a friendly unit to stun a %s unit",
    (player) => {
      const g = setup(),
        paid = g.id("p1", unit, "board"),
        target = g.id(player, unit, "board");
      g.energy("p1", 1);
      g.playerOne.play(g.id("p1", burst, "hand"), { costs: [[paid]], targets: [[target]] });
      expect(g.state.cards[paid].ready).toBe(false);
      settle(g);
      expect(g.state.cards[target].stunned).toBe(true);
    },
  );
});
