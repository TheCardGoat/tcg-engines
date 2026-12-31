import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const trap = "rad-108-167",
  evelynn = "rad-109-167",
  lulu = "rad-110-167",
  hidden = "rad-095-167",
  unit = "ogn-219-298",
  rune = "ogn-166-298";
const resources = () => Array.from({ length: 12 }, () => ({ cardId: rune }));

describe("Bushwhack Trap", () => {
  it.each([
    [0, "ogn-280-298", 1],
    [1, "ogn-280-298", 2],
    [2, "ogn-280-298", 3],
    [1, "ogn-278-298", 3],
  ] as const)("grants additive local slots: %s traps at %s", (count, field, capacity) => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: Array(5).fill(hidden),
          board: [
            ...resources(),
            { cardId: unit, location: "battlefield:0" },
            ...Array.from({ length: count }, () => ({
              cardId: trap,
              location: "battlefield:0" as const,
            })),
          ],
        },
      },
      [field, "ogn-280-298"],
    );
    const cards = g.ids("p1", hidden, "hand");
    g.playerOne.power(rune, 5);
    for (const card of cards.slice(0, capacity)) g.playerOne.hide(card, "battlefield:0");
    g.playerOne.expectFailure({ type: "hide", card: cards[capacity], location: "battlefield:0" });
    expect(Object.values(g.state.cards).filter((c) => c.zone === "hidden")).toHaveLength(capacity);
  });
  it("does not grant capacity from a distant or enemy Trap", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [hidden, hidden],
          board: [
            ...resources(),
            { cardId: unit, location: "battlefield:0" },
            { cardId: trap, location: "battlefield:1" },
          ],
        },
        p2: { board: [{ cardId: trap, location: "battlefield:0" }] },
      },
      ["ogn-280-298", "ogn-280-298"],
    );
    const cards = g.ids("p1", hidden, "hand");
    g.playerOne.power(rune, 2);
    g.playerOne.hide(cards[0], "battlefield:0");
    g.playerOne.expectFailure({ type: "hide", card: cards[1], location: "battlefield:0" });
  });
});
describe("Evelynn, In Control", () => {
  it.each([evelynn, "rad-109a-167", "rad-sp3-005"])(
    "scores only for a friendly facedown card here: %s",
    (cardId) => {
      for (const origin of ["none", "here", "elsewhere"] as const) {
        const g = new RiftboundTestEngine(
          {
            p1: {
              hand: [hidden],
              board: [
                ...resources(),
                { cardId, location: "battlefield:0" },
                ...(origin === "elsewhere"
                  ? [{ cardId: unit, location: "battlefield:1" as const }]
                  : []),
              ],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        );
        if (origin !== "none") {
          g.playerOne.power(rune, 1);
          g.playerOne.hide(
            g.id("p1", hidden, "hand"),
            origin === "here" ? "battlefield:0" : "battlefield:1",
          );
        }
        expect(keyword(g.state, g.card(g.id("p1", cardId, "board")), "disarm")).toBe(1);
        g.playerOne.endTurn();
        g.playerTwo.endTurn();
        g.settle();
        expect(g.playerOne.state.points).toBe(origin === "none" ? 1 : 2);
      }
    },
  );
});
describe("Lulu, Whimsical", () => {
  it.each(["p1", "p2"] as const)(
    "sets another %s unit's base Might, preserving buffs and expiring",
    (player) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            board: [
              { cardId: lulu },
              ...(player === "p1" ? [{ cardId: "rad-067-167", buff: 1 }] : []),
            ],
          },
          p2: { board: player === "p2" ? [{ cardId: "rad-067-167", buff: 1 }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = g.id("p1", lulu, "board"),
        target = g.id(player, "rad-067-167", "board");
      g.playerOne.move([source], "battlefield:0");
      g.settle();
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[source]] });
      const action = { type: "chooseTargets" as const, targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.card(target).baseMightThisTurn).toBe(4);
      expect(g.might(target)).toBe(5);
      while (g.state.showdown) g.pass();
      g.playerOne.endTurn();
      g.settle();
      expect(g.card(target).baseMightThisTurn).toBeUndefined();
      expect(g.might(target)).toBe(9);
    },
  );
  it("may decline and does not affect its own base Might", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: lulu }, { cardId: unit }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    const source = g.id("p1", lulu, "board");
    g.playerOne.move([source], "battlefield:0");
    g.settle();
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.might(source)).toBe(3);
    expect(g.card(g.id("p1", unit, "board")).baseMightThisTurn).toBeUndefined();
  });
});
