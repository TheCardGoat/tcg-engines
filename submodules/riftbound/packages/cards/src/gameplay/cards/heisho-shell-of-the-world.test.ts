import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const field = "ven-158-166",
  unit = "ogn-161-298",
  spell = "ogn-058-298",
  rune = "ogn-089-298",
  sky = "ven-060-166",
  gear = "unl-138-219";
function setup(location: "battlefield:0" | "battlefield:1" | "p2:base" = "battlefield:0") {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell, gear],
        board: [{ cardId: sky }, ...Array.from({ length: 4 }, () => ({ cardId: rune }))],
      },
      p2: {
        hand: [spell],
        board: [{ cardId: unit, location }, ...Array.from({ length: 4 }, () => ({ cardId: rune }))],
      },
    },
    [field, "ogn-278-298"],
  );
}

describe("Heisho, Shell of the World", () => {
  it("waives Deflect for a spell choosing a unit here, preserving the keyword", () => {
    const g = setup(),
      target = g.id("p2", unit, "board");
    g.playerOne.energy(2);
    const action = { type: "play" as const, card: g.id("p1", spell, "hand"), targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.might(target)).toBe(10);
    expect(keyword(g.state, g.card(target), "deflect")).toBe(1);
    expect(
      Object.values(g.state.cards).filter(
        (card) => card.controller === "p1" && card.cardId === rune && card.zone === "board",
      ),
    ).toHaveLength(4);
  });
  it("also waives Deflect for player two without requiring battlefield control", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit, location: "battlefield:0" }] },
        p2: { hand: [spell], board: Array.from({ length: 2 }, () => ({ cardId: rune })) },
      },
      [field, "ogn-278-298"],
    );
    const target = g.id("p1", unit, "board");
    g.playerOne.endTurn();
    g.settle();
    g.playerTwo.energy(2);
    g.playerTwo.play(g.id("p2", spell, "hand"), { targets: [[target]] });
    g.settle();
    expect(g.might(target)).toBe(10);
    expect(keyword(g.state, g.card(target), "deflect")).toBe(1);
  });
  it.each([false, true])(
    "waives all Deflect when choosing a local unit, friendly without Deflect: %s",
    (friendly) => {
      const gate = "ven-150-166";
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [gate],
            board: [
              ...Array.from({ length: 6 }, () => ({ cardId: rune })),
              ...(friendly
                ? [{ cardId: "ogn-219-298", location: "battlefield:0" as const, ready: false }]
                : []),
            ],
          },
          p2: {
            board: [
              ...(!friendly
                ? [{ cardId: unit, location: "battlefield:0" as const, ready: false }]
                : []),
              { cardId: unit, location: "battlefield:1", ready: false },
            ],
          },
        },
        [field, "ogn-278-298"],
      );
      const targets = Object.values(g.state.cards)
        .filter(
          (card) =>
            card.zone === "board" && (card.cardId === unit || card.cardId === "ogn-219-298"),
        )
        .map((card) => card.id);
      g.playerOne.energy(3);
      g.playerOne.power(rune);
      const action = { type: "play" as const, card: g.id("p1", gate, "hand"), targets: [targets] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.playerOne.state.runeDeck).toHaveLength(1);
      expect(targets.map((id) => g.card(id).ready)).toEqual([true, true]);
    },
  );
  it.each(["battlefield:1", "p2:base"] as const)("still charges Deflect at %s", (location) => {
    const g = setup(location),
      target = g.id("p2", unit, "board");
    g.playerOne.energy(2);
    const action = { type: "play" as const, card: g.id("p1", spell, "hand"), targets: [[target]] };
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.playerOne.power(rune);
    g.act("p1", action);
    g.settle();
    expect(g.might(target)).toBe(10);
  });
  it.each([true, false])(
    "applies to activated abilities only when the target is here (%s)",
    (here) => {
      const g = setup(here ? "battlefield:0" : "battlefield:1"),
        target = g.id("p2", unit, "board");
      g.playerOne.energy(1);
      const action = {
        type: "activate" as const,
        card: g.id("p1", sky, "board"),
        ability: 0,
        targets: [[target]],
        costs: [[g.id("p1", gear, "hand")]],
      };
      if (!here) {
        g.playerOne.expectFailure(action);
        g.playerOne.power(rune);
      }
      g.act("p1", action);
      g.settle();
      expect(g.card(target).damage).toBe(4);
      expect(g.playerOne.state.energy).toBe(0);
    },
  );
});
