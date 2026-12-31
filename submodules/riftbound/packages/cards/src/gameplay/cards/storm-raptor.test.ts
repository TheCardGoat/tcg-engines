import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";
import { raptor, unit, runes, settle, fund } from "../testing/radiance-calm-support.ts";

describe("Raptor", () => {
  it("requires Deflect payment when chosen by an opposing spell", () =>
    expectDeflectPayment("rad-036-167"));
  it.each([
    ["battlefield:0", true, "p2", 1],
    ["battlefield:1", true, "p2", 0],
    ["battlefield:0", false, "p2", 0],
    ["battlefield:0", true, "p1", 0],
  ] as const)(
    "Raptor observes only local stunned enemy deaths (%s, %s, %s)",
    (location, stunned, owner, draw) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: ["rad-013-167", ...(stunned ? ["ogn-050-298"] : [])],
            board: [
              {
                cardId: raptor,
                ...(owner === "p2" && location === "battlefield:0"
                  ? {}
                  : { location: "battlefield:0" as const }),
              },
              ...(owner === "p1" ? [{ cardId: unit, location }] : []),
              ...Array.from({ length: 12 }, () => ({ cardId: runes.fury })),
              ...Array.from({ length: 12 }, () => ({ cardId: runes.calm })),
            ],
          },
          p2: { board: owner === "p2" ? [{ cardId: unit, location }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const target = g.id(owner, unit, "board");
      expect(keyword(g.state, g.state.cards[g.id("p1", raptor, "board")], "deflect")).toBe(1);
      if (stunned) {
        fund(g, "ogn-050-298");
        g.playerOne.play(g.id("p1", "ogn-050-298", "hand"), { targets: [[target]] });
        settle(g);
        expect(g.state.cards[target].stunned).toBe(true);
      }
      if (owner === "p2" && location === "battlefield:0") {
        g.playerOne.move([g.id("p1", raptor, "board")], "battlefield:0");
        settle(g);
        if (g.state.priority !== "p1") g.pass();
      }
      fund(g, "rad-013-167");
      g.playerOne.play(g.id("p1", "rad-013-167", "hand"), { modes: [0], targets: [[target]] });
      settle(g);
      expect(g.state.cards[target].zone).toBe("trash");
      expect(g.state.players.p1.hand).toHaveLength(draw);
    },
  );
});
