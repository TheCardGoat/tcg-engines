import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const keeper = "ven-119-166",
  unit = "ogn-219-298",
  rune = "ogn-214-298",
  retreat = "ogn-104-298";
function setup(count: number, enemy = false, both = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [keeper, retreat],
        board: [
          ...Array.from({ length: 7 }, () => ({ cardId: rune })),
          ...(!enemy
            ? Array.from({ length: count }, () => ({
                cardId: unit,
                location: "battlefield:0" as const,
              }))
            : []),
          ...(both
            ? Array.from({ length: 2 }, () => ({
                cardId: unit,
                location: "battlefield:1" as const,
              }))
            : []),
        ],
      },
      p2: {
        board: enemy
          ? Array.from({ length: count }, () => ({
              cardId: unit,
              location: "battlefield:0" as const,
            }))
          : [],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Keeper of Law", () => {
  it.each([0, 1, 2, 3])(
    "discounts only with exactly two units at a controlled battlefield (%i)",
    (count) => {
      const g = setup(count);
      g.playerOne.energy(3);
      const action = { type: "play" as const, card: g.id("p1", keeper, "hand") };
      if (count !== 2) {
        const before = g.state;
        g.playerOne.expectFailure(action);
        expect(g.state).toEqual(before);
        g.playerOne.energy(2);
        g.playerOne.power(rune);
      }
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.card(action.card).zone).toBe("board");
    },
  );
  it("does not discount for an opponent-controlled battlefield", () => {
    const g = setup(2, true);
    g.playerOne.energy(3);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", keeper, "hand") });
  });
  it("applies the discount once even with two qualifying battlefields", () => {
    const g = setup(2, false, true);
    g.playerOne.energy(1);
    const action = { type: "play" as const, card: g.id("p1", keeper, "hand") };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(2);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("rechecks the count after a unit returns to hand", () => {
    const g = setup(2);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[g.id("p1", unit, "board")]] });
    g.settle();
    g.playerOne.energy(3);
    const action = { type: "play" as const, card: g.id("p1", keeper, "hand") };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(2);
    g.playerOne.power(rune);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(0);
  });
});
