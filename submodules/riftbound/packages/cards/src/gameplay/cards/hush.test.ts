import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { hush, unit, runes, resources, settle } from "../testing/hush-orianna.ts";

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
    g.energy("p1", c.energy);
    g.power("p1", spell === "ogn-229-298" ? runes.order : runes.fury, c.power);
    g.act("p1", {
      type: "play",
      card: played,
      targets: [[victim]],
      ...(spell === "rad-013-167" ? { modes: [0] } : {}),
    });
    if (g.state.priority !== "p2") g.pass();
    g.energy("p2", 1);
    g.power("p2", runes.calm, 2);
    const action = { type: "play" as const, card: g.id("p2", hush, "hand"), targets: [[played]] };
    expect(g.attempt("p2", action).ok).toBe(allowed);
    if (allowed) {
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
      g.act("p2", action);
      settle(g);
      expect(g.state.cards[victim].zone).toBe("board");
      expect(g.state.cards[played].zone).toBe("trash");
    }
  });
});
