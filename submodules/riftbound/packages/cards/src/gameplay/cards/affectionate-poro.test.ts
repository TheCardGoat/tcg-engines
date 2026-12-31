import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const poro = "ven-024-166",
  big = "ogn-088-298",
  small = "ogn-044-298",
  barrier = "ven-126-166",
  rune = "ogn-214-298",
  flash = "ogs-011-024";
function setup(enemy = true) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [barrier, flash],
        board: [
          { cardId: poro },
          { cardId: big },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: enemy ? [{ cardId: small, location: "battlefield:0" }] : [] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine, hurt = false) {
  for (let i = 0; i < 80; i++) {
    const s = g.state;
    if (s.prompt?.type === "damage") {
      const id = g.id("p1", poro, "board"),
        order = [...s.prompt.targets].sort(
          (a, b) => (a === id ? (hurt ? -1 : 1) : 0) - (b === id ? (hurt ? -1 : 1) : 0),
        );
      g.asPlayer(s.prompt.player).assignDamage(order);
    } else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else {
      expect(applyAction(JSON.parse(JSON.stringify(s)), s.priority, { type: "pass" }).ok).toBe(
        true,
      );
      g.pass();
    }
  }
  throw new Error("Unsettled");
}
function attack(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", poro, "board"), g.id("p1", big, "board")], "battlefield:0");
}
describe("Affectionate Poro", () => {
  it("draws when a companion takes all combat damage", () => {
    const g = setup(),
      before = g.playerOne.state.hand.length;
    attack(g);
    settle(g);
    expect(g.playerOne.state.hand).toHaveLength(before + 1);
  });
  it("does not draw after taking damage, even though combat cleanup clears the marks", () => {
    const g = setup(),
      before = g.playerOne.state.hand.length;
    attack(g);
    settle(g, true);
    const id = g.id("p1", poro, "board");
    expect(g.card(id)).toMatchObject({ damage: 0, damagedThisTurn: true });
    expect(g.playerOne.state.hand).toHaveLength(before);
    g.playerOne.endTurn();
    settle(g);
    expect(g.card(id).damagedThisTurn).toBe(false);
  });
  it("counts fully prevented combat damage as no damage dealt", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    g.playerOne.energy(2);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", barrier, "hand"), { targets: [[id]] });
    settle(g);
    const before = g.playerOne.state.hand.length;
    attack(g);
    settle(g, true);
    expect(g.card(id).damagedThisTurn).toBeFalsy();
    expect(g.playerOne.state.hand).toHaveLength(before + 1);
  });
  it("does not draw for an uncontested showdown", () => {
    const g = setup(false),
      before = g.playerOne.state.hand.length;
    attack(g);
    settle(g);
    expect(g.playerOne.state.hand).toHaveLength(before);
  });
  it("remembers participation after returning to base during the combat", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    attack(g);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[id]] });
    const before = g.playerOne.state.hand.length;
    settle(g);
    expect(g.card(id).location).toBe("p1:base");
    expect(g.playerOne.state.hand).toHaveLength(before + 1);
  });
});
