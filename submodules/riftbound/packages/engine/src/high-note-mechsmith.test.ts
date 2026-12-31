import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const note = "rad-048-167",
  smith = "rad-049-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));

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
      g.playerOne.energy(3);
      const action = { type: "play" as const, card: g.id("p1", note, "hand"), targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.might(target)).toBe(2);
      g.playerOne.endTurn();
      expect(g.might(target)).toBe(4);
    },
  );
  it("counts at resolution after a Reaction readies an exhausted unit", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [note, "rad-034-167"], board: [...resources(), { cardId: unit, ready: false }] },
      p2: { board: [{ cardId: unit }] },
    });
    const ally = g.id("p1", unit, "board"),
      target = g.id("p2", unit, "board");
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", note, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", "rad-034-167", "hand"), { targets: [[ally]] });
    g.settle();
    expect(g.card(ally).ready).toBe(true);
    expect(g.might(target)).toBe(4);
  });
});
describe("Industrious Mechsmith", () => {
  it("plays an exhausted 3 Might Mech at its entry location", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [smith], board: resources() } });
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", smith, "hand"));
    g.settle();
    const mech = g.id("p1", "token:mech", "board");
    expect(g.card(mech)).toMatchObject({ ready: false, location: "p1:base" });
    expect(g.might(mech)).toBe(3);
  });
});
