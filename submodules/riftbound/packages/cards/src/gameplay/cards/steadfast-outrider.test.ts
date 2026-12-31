import { describe, expect, it } from "vitest";
import { expectTankAssignment } from "../testing/keywords.ts";
import { RiftboundTestEngine, keyword, might } from "../../../../engine/src/index.ts";
import {
  outrider,
  unit,
  portal,
  recruit,
  resources,
  settle,
} from "../testing/radiance-devourer-spirit-display-outrider.ts";

describe("Steadfast Outrider", () => {
  it("must be assigned combat damage before a non-Tank ally", () => {
    expectTankAssignment(outrider);
  });
  it.each(["none", "one", "twoUnits", "unitGear", "twoGear", "base", "enemyGear"] as const)(
    "counts only two other friendly units/gear at its battlefield: %s",
    (kind) => {
      const location = kind === "base" ? ("p1:base" as const) : ("battlefield:0" as const),
        allies =
          kind === "twoUnits" || kind === "base"
            ? [
                { cardId: unit, location },
                { cardId: recruit, location },
              ]
            : kind === "one"
              ? [{ cardId: unit, location }]
              : kind === "unitGear"
                ? [
                    { cardId: unit, location },
                    { cardId: portal, location },
                  ]
                : kind === "twoGear"
                  ? [
                      { cardId: portal, location },
                      { cardId: portal, location },
                    ]
                  : [];
      const g = new RiftboundTestEngine(
          {
            p1: { board: [...resources(), { cardId: outrider, location }, ...allies] },
            p2: {
              board:
                kind === "enemyGear"
                  ? [
                      { cardId: portal, location: "battlefield:0" },
                      { cardId: portal, location: "battlefield:0" },
                    ]
                  : [],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        source = g.id("p1", outrider, "board");
      expect(keyword(g.state, g.state.cards[source], "tank")).toBe(1);
      expect(might(g.state, g.state.cards[source])).toBe(
        ["twoUnits", "unitGear", "twoGear"].includes(kind) ? 5 : 3,
      );
    },
  );
  it("loses the bonus as soon as one of its two qualifying allies leaves", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-101-167"],
          board: [
            ...resources(),
            { cardId: outrider, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
            { cardId: portal, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", outrider, "board");
    expect(might(g.state, g.state.cards[source])).toBe(5);
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", "rad-101-167", "hand"), {
      targets: [[g.id("p1", portal, "board")]],
    });
    settle(g);
    expect(might(g.state, g.state.cards[source])).toBe(3);
  });
});
