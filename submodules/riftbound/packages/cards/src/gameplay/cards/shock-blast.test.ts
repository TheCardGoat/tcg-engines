import { describe, expect, it } from "vitest";
import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  blast,
  formula,
  poro,
  tome,
  unit,
  big,
  mind,
  setup,
  settle,
  empowerGear,
} from "../testing/empowered-passives.ts";

describe("Shock Blast", () => {
  it.each(["none", "unit", "gear", "enemy"] as const)(
    "checks controlled empowered objects: %s",
    (kind) => {
      const g = setup(
          { hand: [blast, unit], board: [{ cardId: poro }, { cardId: formula }, { cardId: tome }] },
          { board: [{ cardId: tome }, { cardId: big, location: "battlefield:0" }] },
        ),
        target = g.id("p2", big, "board");
      if (kind === "unit") {
        g.playerOne.activate(g.id("p1", poro, "board"), 0, { costs: [[g.id("p1", unit, "hand")]] });
        settle(g);
      }
      if (kind === "gear" || kind === "enemy")
        empowerGear(g, g.id(kind === "gear" ? "p1" : "p2", tome, "board"));
      g.energy("p1", 1);
      g.power("p1", mind);
      const action = {
          type: "play" as const,
          card: g.id("p1", blast, "hand"),
          targets: [[target]],
        },
        discounted = kind === "unit" || kind === "gear";
      if (!discounted) {
        g.playerOne.expectFailure(action);
        g.energy("p1", 2);
      }
      g.act("p1", action);
      settle(g);
      expect(g.state.players.p1.energy).toBe(0);
      expect(g.state.cards[target].damage).toBe(4);
    },
  );
  it("still requires Mind power and cannot target a base unit", () => {
    const g = setup(
        { hand: [blast], board: [{ cardId: tome }] },
        { board: [{ cardId: big }, { cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", tome, "board");
    g.playerOne.activate(id, 0);
    settle(g);
    g.energy("p1", 1);
    const spell = g.id("p1", blast, "hand"),
      targets = g.ids("p2", big, "board");
    g.playerOne.expectFailure({ type: "play", card: spell, targets: [[targets[1]]] });
    g.power("p1", mind);
    g.playerOne.expectFailure({ type: "play", card: spell, targets: [[targets[0]]] });
    expect(g.attempt("p1", { type: "play", card: spell, targets: [[targets[1]]] }).ok).toBe(true);
  });
  it("loses the discount when Tome spends Empowered", () => {
    const g = setup(
        { hand: [blast], board: [{ cardId: tome }, { cardId: formula }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", tome, "board");
    empowerGear(g, id);
    g.energy("p1", 2);
    g.power("p1", mind);
    g.playerOne.activate(id, 1, { costs: [[id]] });
    settle(g);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", blast, "hand"),
      targets: [[g.id("p2", big, "board")]],
    });
  });
  it("suggests its discounted play after a JSON round trip", () => {
    const g = setup(
        { hand: [blast], board: [{ cardId: tome }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", tome, "board");
    g.playerOne.activate(id, 0);
    settle(g);
    g.energy("p1", 1);
    g.power("p1", mind);
    const s = JSON.parse(JSON.stringify(g.state)),
      spell = g.id("p1", blast, "hand"),
      action = Array.from(suggestedActions(s, "p1")).find(
        (a) => a.type === "play" && a.card === spell,
      );
    if (!action) throw new Error("Missing play");
    expect(applyAction(s, "p1", action).ok).toBe(true);
  });
});
