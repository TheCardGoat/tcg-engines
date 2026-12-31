import { describe, expect, it } from "vitest";
import { expectDeploy } from "../testing/keywords.ts";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { trap, hidden, unit, rune, resources } from "../testing/radiance-trap-evelynn-lulu.ts";

describe("Bushwhack Trap", () => {
  it("obeys Deploy when played and held by an opponent", () => {
    expectDeploy("rad-108-167", 1);
  });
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
    g.power("p1", rune, 5);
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
    g.power("p1", rune, 2);
    g.playerOne.hide(cards[0], "battlefield:0");
    g.playerOne.expectFailure({ type: "hide", card: cards[1], location: "battlefield:0" });
  });
});
