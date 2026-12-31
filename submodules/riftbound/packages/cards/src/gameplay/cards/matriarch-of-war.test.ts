import { describe, expect, it } from "vitest";

import {
  matriarch,
  gear,
  unit,
  rune,
  setup,
  empowerGear,
  use,
} from "../testing/empower-legends.ts";

describe("matriarch-of-war", () => {
  it.each(["p1", "p2"] as const)(
    "Matriarch readies a %s unit after spending any-domain Power",
    (player) => {
      const g = setup(
        matriarch,
        { board: [{ cardId: gear }, { cardId: unit, ready: false }] },
        { board: [{ cardId: unit, ready: false }] },
      );
      empowerGear(g, g.id("p1", gear, "board"));
      const id = g.id(player, unit, "board"),
        legend = g.id("p1", matriarch, "legend");
      g.playerOne.expectFailure({
        type: "activate",
        card: legend,
        ability: 0,
        costs: [[legend]],
        targets: [[id]],
      });
      g.power("p1", rune);
      use(g, matriarch, id);
      expect(g.state.cards[id].ready).toBe(true);
      expect(g.state.players.p1.power.calm).toBe(0);
    },
  );
});
