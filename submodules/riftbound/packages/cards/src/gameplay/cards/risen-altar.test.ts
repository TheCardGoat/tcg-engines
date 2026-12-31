import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const altar = "ven-163-166",
  kayle = "ven-134-166",
  fiend = "ven-014-166",
  rune = "ogn-089-298";
function setup(location: "p1:base" | "battlefield:0" | "battlefield:1" = "battlefield:0") {
  return new RiftboundTestEngine(
    {
      p1: {
        board: [
          { cardId: kayle, location },
          { cardId: fiend, location },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
    },
    [altar, "ogn-278-298"],
  );
}

describe("Risen Altar", () => {
  it("reduces Energy on each Empower activation at the battlefield", () => {
    const g = setup();
    const id = g.id("p1", kayle, "board");
    for (let i = 1; i <= 3; i++) {
      g.playerOne.energy(2);
      g.playerOne.activate(id, 0);
      g.settle();
      expect(g.card(id).empowermentCount).toBe(i);
      expect(g.playerOne.state.energy).toBe(0);
    }
  });
  it("allows reducing Power instead and exposes that legal action", () => {
    const g = setup();
    g.playerOne.energy(2);
    const id = g.id("p1", fiend, "board");
    const a = { type: "activate" as const, card: id, ability: 0, discountPower: 1 };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(a));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle();
    expect(g.card(id).empowered).toBe(true);
  });
  it.each(["p1:base", "battlefield:1"] as const)("does not discount units at %s", (location) => {
    const g = setup(location);
    g.playerOne.energy(2);
    g.playerOne.expectFailure({ type: "activate", card: g.id("p1", kayle, "board"), ability: 0 });
    g.playerOne.expectFailure({
      type: "activate",
      card: g.id("p1", fiend, "board"),
      ability: 0,
      discountPower: 1,
    });
  });
  it("rejects excessive or fractional allocations", () => {
    const g = setup();
    for (const discountPower of [-1, 0.5, 2])
      g.playerOne.expectFailure({
        type: "activate",
        card: g.id("p1", fiend, "board"),
        ability: 0,
        discountPower,
      });
  });
});
