import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { soul, gear, unit, setup, settle, empowerGear, use } from "../testing/empower-legends.ts";

describe("Soul's Reflection rejects", () => {
  it("Soul's Reflection rejects a base unit without spending its costs", () => {
    const g = setup(soul, { board: [{ cardId: gear }, { cardId: unit }] });
    empowerGear(g, g.id("p1", gear, "board"));
    const id = g.id("p1", soul, "legend"),
      before = g.state;
    g.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 0,
      costs: [[id]],
      targets: [[g.id("p1", unit, "board")]],
    });
    expect(g.state).toEqual(before);
  });
  it.each(["p1", "p2"] as const)(
    "Soul's Reflection reduces a %s battlefield unit until end of turn",
    (player) => {
      const g = setup(
        soul,
        { board: [{ cardId: gear }, { cardId: unit, location: "battlefield:0" }] },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      );
      empowerGear(g, g.id("p1", gear, "board"));
      const id = g.id(player, unit, "board");
      use(g, soul, id);
      expect(might(g.state, g.state.cards[id])).toBe(2);
      g.playerOne.endTurn();
      settle(g);
      expect(might(g.state, g.state.cards[id])).toBe(4);
    },
  );
});
