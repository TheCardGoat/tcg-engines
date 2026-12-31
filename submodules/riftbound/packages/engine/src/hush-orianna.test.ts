import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const hush = "rad-041-167",
  orianna = "rad-042-167",
  unit = "ogn-219-298";
const runes = { order: "ogn-214-298", calm: "ogn-042-298", fury: "ogn-007-298" };
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));

describe("Hush", () => {
  it.each([
    ["ogn-229-298", true],
    ["rad-013-167", false],
  ] as const)("checks printed Power of %s", (spell, allowed) => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: resources() },
        p2: { hand: [hush], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const victim = g.id("p2", unit, "board"),
      played = g.id("p1", spell, "hand"),
      c = getGameplayCard(spell).cost;
    g.playerOne.energy(c.energy);
    g.playerOne.power(spell === "ogn-229-298" ? runes.order : runes.fury, c.power);
    g.act("p1", {
      type: "play",
      card: played,
      targets: [[victim]],
      ...(spell === "rad-013-167" ? { modes: [0] } : {}),
    });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.power(runes.calm, 2);
    const action = { type: "play" as const, card: g.id("p2", hush, "hand"), targets: [[played]] };
    expect(g.attempt("p2", action).ok).toBe(allowed);
    if (allowed) {
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
      g.act("p2", action);
      g.settle();
      expect(g.card(victim).zone).toBe("board");
      expect(g.card(played).zone).toBe("trash");
    }
  });
});
describe("Orianna, Exquisite", () => {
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
    expect(keyword(g.state, g.card(id), "shield")).toBe(1);
    g.playerOne.move([id], "battlefield:0");
    g.settle();
    g.pass();
    g.pass();
    for (let i = 0; i < 2; i++) {
      const p = g.state.prompt;
      if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    }
    g.settle();
    expect(g.card(enemy).zone).toBe(deals ? "trash" : "board");
  });
});
