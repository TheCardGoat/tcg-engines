import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  spirit,
  unit,
  rune,
  portal,
  kill,
  resources,
  settle,
} from "../testing/radiance-devourer-spirit-display-outrider.ts";

describe("Mournful Spirit", () => {
  it.each(["unit", "gear", "decline"] as const)(
    "kills an optional unit or gear at its former battlefield: %s",
    (choice) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [kill],
            board: [
              ...resources(),
              { cardId: spirit, location: "battlefield:0" },
              { cardId: unit, location: "battlefield:0" },
            ],
          },
          p2: {
            board: [
              { cardId: portal, location: "battlefield:0" },
              { cardId: unit, location: "battlefield:1" },
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = g.id("p1", spirit, "board"),
        localUnit = g.id("p1", unit, "board"),
        localGear = g.id("p2", portal, "board");
      g.energy("p1", 4);
      g.power("p1", rune, 2);
      g.playerOne.play(g.id("p1", kill, "hand"), { targets: [[source]] });
      settle(g);
      expect(g.state.cards[source].zone).toBe("trash");
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
      const action =
        choice === "decline"
          ? { type: "chooseTargets" as const, targets: [], payCost: false }
          : {
              type: "chooseTargets" as const,
              targets: [[choice === "unit" ? localUnit : localGear]],
            };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[localUnit].zone).toBe(choice === "unit" ? "trash" : "board");
      expect(g.state.cards[localGear].zone).toBe(choice === "gear" ? "trash" : "board");
    },
  );
});
