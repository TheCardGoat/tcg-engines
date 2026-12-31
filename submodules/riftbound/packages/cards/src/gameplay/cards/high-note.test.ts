import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { note, unit, resources, settle } from "../testing/high-note-mechsmith.ts";

describe("High Note", () => {
  it.each(["p1", "p2"] as const)(
    "reduces a %s unit by only friendly exhausted units and expires",
    (player) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [note],
            board: [
              ...resources(),
              { cardId: unit },
              { cardId: unit, ready: false },
              { cardId: unit, ready: false },
              { cardId: "ogn-090-298", ready: false },
            ],
          },
          p2: { board: [{ cardId: unit }, { cardId: unit, ready: false }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const target = g.id(player, unit, "board");
      g.energy("p1", 3);
      const action = { type: "play" as const, card: g.id("p1", note, "hand"), targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(might(g.state, g.state.cards[target])).toBe(2);
      g.playerOne.endTurn();
      expect(might(g.state, g.state.cards[target])).toBe(4);
    },
  );
  it("counts at resolution after a Reaction readies an exhausted unit", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [note, "rad-034-167"], board: [...resources(), { cardId: unit, ready: false }] },
      p2: { board: [{ cardId: unit }] },
    });
    const ally = g.id("p1", unit, "board"),
      target = g.id("p2", unit, "board");
    g.energy("p1", 3);
    g.playerOne.play(g.id("p1", note, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p1") g.pass();
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", "rad-034-167", "hand"), { targets: [[ally]] });
    settle(g);
    expect(g.state.cards[ally].ready).toBe(true);
    expect(might(g.state, g.state.cards[target])).toBe(4);
  });
});
