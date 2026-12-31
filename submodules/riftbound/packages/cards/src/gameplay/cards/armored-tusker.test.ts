import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { tusker, unit, settle } from "../testing/radiance-body-units.ts";

describe("Armored Tusker", () => {
  it.each([false, true])(
    "optionally deals its current aura-inclusive Shield after moving: %s",
    (accept) => {
      const g = new RiftboundTestEngine(
          {
            p1: {
              board: [{ cardId: tusker }, { cardId: "rad-044-167", location: "battlefield:0" }],
            },
            p2: { board: [{ cardId: "rad-067-167", location: "battlefield:1" }] },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        target = g.id("p2", "rad-067-167", "board");
      g.playerOne.move([g.id("p1", tusker, "board")], "battlefield:0");
      settle(g);
      if (!accept) g.playerOne.chooseTargets([], { payCost: false });
      else g.playerOne.chooseTargets([[target]]);
      settle(g);
      expect(g.state.cards[target].damage).toBe(accept ? 5 : 0);
    },
  );
  it("requires damage assignment to its Tank before other defenders", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit }] },
        p2: {
          board: [
            { cardId: tusker, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const tank = g.id("p2", tusker, "board"),
      other = g.id("p2", unit, "board");
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    settle(g);
    expect(might(g.state, g.state.cards[tank])).toBe(7);
    g.pass();
    g.pass();
    g.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    expect(g.attempt("p1", { type: "assignDamage", order: [tank, other] }).ok).toBe(true);
  });
});
