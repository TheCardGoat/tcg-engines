import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const gear = "ven-137-166",
  host = "ogn-219-298",
  big = "ogn-088-298",
  small = "ogn-210-298",
  rune = "ogn-214-298";
function setup() {
  return new RiftboundTestEngine({
    p1: {
      hand: ["ogn-224-298", "ogn-224-298", "sfd-002-221"],
      board: [
        { cardId: host },
        { cardId: big, buff: 1 },
        { cardId: small },
        { cardId: gear },
        { cardId: gear },
        ...Array.from({ length: 16 }, () => ({ cardId: rune })),
        ...Array.from({ length: 8 }, () => ({ cardId: "ogn-007-298" })),
      ],
    },
    p2: { board: [{ cardId: host }] },
  });
}

function equip(g: RiftboundTestEngine, gearId: string, hostId: string) {
  g.playerOne.energy(1);
  g.playerOne.power(rune);
  g.playerOne.activate(gearId, 0, { targets: [[hostId]] });
  g.settle();
}
function choose(g: RiftboundTestEngine, id: string) {
  g.playerOne.chooseCards([id]);
  g.settle();
}
function killGear(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(2);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", "ogn-224-298", "hand"), { targets: [[id]] });
  g.settle();
}
function strength(g: RiftboundTestEngine, id: string) {
  return g.might(id);
}
describe("Shady Spectacles", () => {
  it("chooses another friendly unit while attaching and copies traits without buffs", () => {
    const g = setup(),
      id = g.id("p1", host, "board");
    equip(g, g.ids("p1", gear, "board")[0], id);
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "attachmentCopy" });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [id] });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [g.id("p2", host, "board")] });
    const a = { type: "chooseCards" as const, cards: [g.id("p1", big, "board")] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle();
    expect(strength(g, id)).toBe(8);
    expect(g.card(id).copiedCard?.cardId).toBe(big);
  });
  it("restores the previous host when reattached and copies the newly chosen unit", () => {
    const g = setup(),
      id = g.id("p1", host, "board"),
      equipment = g.ids("p1", gear, "board")[0],
      other = g.id("p1", "sfd-002-221", "hand");
    equip(g, equipment, id);
    choose(g, g.id("p1", big, "board"));
    g.playerOne.energy(6);
    g.playerOne.power("ogn-007-298");
    g.playerOne.play(other);
    g.settle();
    g.playerOne.chooseTargets([[equipment]]);
    g.settle();
    g.playerOne.energy(1);
    g.playerOne.payEquip({ pay: true, ability: 0 });
    g.settle();
    choose(g, id);
    expect(strength(g, id)).toBe(4);
    // Attachment ends the old copy before choosing the new copy source.
    expect(strength(g, other)).toBe(4);
  });
  it("removes only the departing Equipment's copy layer", () => {
    const g = setup(),
      id = g.id("p1", host, "board"),
      [first, second] = g.ids("p1", gear, "board");
    equip(g, first, id);
    choose(g, g.id("p1", big, "board"));
    equip(g, second, id);
    choose(g, g.id("p1", small, "board"));
    expect(strength(g, id)).toBe(2);
    killGear(g, first);
    expect(strength(g, id)).toBe(2);
    killGear(g, second);
    expect(strength(g, id)).toBe(4);
  });
  it("can attach with no other friendly unit, without a copy", () => {
    const g = new RiftboundTestEngine({
        p1: { board: [{ cardId: host }, { cardId: gear }, { cardId: rune }, { cardId: rune }] },
      }),
      id = g.id("p1", host, "board");
    equip(g, g.id("p1", gear, "board"), id);
    expect(g.state.prompt).toBeUndefined();
    expect(strength(g, id)).toBe(4);
  });
});
