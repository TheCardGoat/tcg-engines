import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const blade = "ven-011-166",
  unit = "ogn-219-298",
  other = "ogn-044-298",
  rune = "ogn-007-298",
  flash = "ogs-011-024";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [flash, "sfd-011-221"],
        board: [
          { cardId: blade },
          { cardId: unit },
          { cardId: other },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function equip(g: RiftboundTestEngine, id: string) {
  g.playerOne.power(rune);
  g.playerOne.activate(g.id("p1", blade, "board"), 0, { targets: [[id]] });
  g.settle({ triggerOrder: "listed", showdown: true });
}
function move(g: RiftboundTestEngine, id: string) {
  const action = { type: "move" as const, cards: [id], destination: "battlefield:0" as const };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed", showdown: true });
}
function strength(g: RiftboundTestEngine, id: string) {
  return g.might(id);
}
describe("Pendulum Blade", () => {
  it("adds printed Might Bonus and grants +2 to the bearer when moving to a battlefield", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    equip(g, id);
    expect(strength(g, id)).toBe(5);
    move(g, id);
    expect(strength(g, id)).toBe(7);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed", showdown: true });
    expect(strength(g, id)).toBe(5);
  });
  it("does not grant the move trigger while unattached", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    move(g, id);
    expect(strength(g, id)).toBe(4);
  });
  it("does not trigger when the bearer moves to base", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    equip(g, id);
    move(g, id);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed", showdown: true });
    expect(g.card(id).location).toBe("p1:base");
    expect(strength(g, id)).toBe(7);
  });
  it("leaves the resolved modifier on the old bearer when reattached", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      next = g.id("p1", other, "board");
    equip(g, id);
    move(g, id);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", "sfd-011-221", "hand"), {
      targets: [[next], [g.id("p1", blade, "board")]],
    });
    g.settle({ triggerOrder: "listed", showdown: true });
    g.playerOne.chooseOption(0);
    g.settle({ triggerOrder: "listed", showdown: true });
    expect(strength(g, id)).toBe(6);
    expect(strength(g, next)).toBe(3);
    move(g, next);
    expect(strength(g, next)).toBe(5);
  });
});
