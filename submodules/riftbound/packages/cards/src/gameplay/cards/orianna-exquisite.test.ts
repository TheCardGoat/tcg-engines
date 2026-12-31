import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { orianna, unit, settle } from "../testing/hush-orianna.ts";

describe("Orianna, Exquisite", () => {
  it("gets Shield only while defending", () => {
    expectCombatMightKeyword(orianna, "shield", 1);
  });
  it.each([
    [orianna, "friendly", true],
    ["rad-042a-167", "friendly", true],
    [orianna, "none", false],
    [orianna, "distant", false],
    [orianna, "enemy", false],
  ] as const)("combat damage for %s with %s gear", (cardId, where, deals) => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId },
            ...(where === "friendly" || where === "distant"
              ? [
                  {
                    cardId: "token:bomb",
                    location:
                      where === "friendly"
                        ? ("battlefield:0" as const)
                        : ("battlefield:1" as const),
                  },
                ]
              : []),
          ],
        },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            ...(where === "enemy"
              ? [{ cardId: "token:bomb", location: "battlefield:0" as const }]
              : []),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", cardId, "board"),
      enemy = g.id("p2", unit, "board");
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(1);
    g.playerOne.move([id], "battlefield:0");
    settle(g);
    g.pass();
    g.pass();
    for (let i = 0; i < 2; i++) {
      const p = g.state.prompt;
      if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    }
    settle(g);
    expect(g.state.cards[enemy].zone).toBe(deals ? "trash" : "board");
  });
});
