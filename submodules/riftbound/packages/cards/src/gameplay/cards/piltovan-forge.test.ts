import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const forge = "ven-161-166",
  syren = "ogn-184-298",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
function setup(control = true) {
  return new RiftboundTestEngine(
    {
      p1: {
        board: [
          { cardId: unit, location: control ? "battlefield:0" : "p1:base" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: syren },
          { cardId: syren },
          { cardId: "sfd-t03" },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
    },
    [forge, "ogn-278-298"],
  );
}

function action(g: RiftboundTestEngine, index = 0) {
  return {
    type: "activate" as const,
    card: g.ids("p1", syren, "board")[index],
    ability: 0,
    targets: [[g.ids("p1", unit, "board").find((id) => g.card(id).location === "battlefield:1")!]],
  };
}
describe("Piltovan Forge", () => {
  it("discounts only the first gear ability and survives serialization", () => {
    const g = setup();
    const a = action(g);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle({ showdown: true });
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn).toBe(1);
    g.playerOne.expectFailure(action(g, 1));
    g.playerOne.energy(1);
    g.act("p1", action(g, 1));
    g.settle({ showdown: true });
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn).toBe(2);
  });
  it("requires control, and a failed attempt does not consume the first activation", () => {
    const g = setup(false);
    g.playerOne.expectFailure(action(g));
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn ?? 0).toBe(0);
    const mover = g.ids("p1", unit, "board").find((id) => g.card(id).location === "p1:base")!;
    g.playerOne.move([mover], "battlefield:0");
    g.settle({ showdown: true });
    g.act("p1", action(g));
    g.settle({ showdown: true });
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn).toBe(1);
  });
  it("counts a free token gear activation even before taking control", () => {
    const g = setup(false);
    const gold = g.id("p1", "sfd-t03", "board");
    g.playerOne.activate(gold, 0, { costs: [[gold]] });
    g.settle({ showdown: true });
    const mover = g.ids("p1", unit, "board").find((id) => g.card(id).location === "p1:base")!;
    g.playerOne.move([mover], "battlefield:0");
    g.settle({ showdown: true });
    g.playerOne.expectFailure(action(g));
    g.playerOne.energy(1);
    g.act("p1", action(g));
    g.settle({ showdown: true });
  });
  it("does not discount or count Weaponmaster's Equip payment", () => {
    const warrior = "sfd-002-221",
      equipment = "sfd-030-221";
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [warrior],
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: equipment },
            ...Array.from({ length: 10 }, () => ({ cardId: "ogn-007-298" })),
          ],
        },
      },
      [forge, "ogn-278-298"],
    );
    g.playerOne.energy(6);
    g.playerOne.power("ogn-007-298", 1);
    g.playerOne.play(g.id("p1", warrior, "hand"));
    g.settle({ showdown: true });
    g.playerOne.chooseTargets([[g.id("p1", equipment, "board")]]);
    g.settle({ showdown: true });
    expect(g.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 1, power: 0 } }],
    });
    g.playerOne.expectFailure({ type: "payEquip", pay: true, ability: 0 });
    g.playerOne.payEquip({ pay: false });
    g.settle({ showdown: true });
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn ?? 0).toBe(0);
    g.playerOne.power("ogn-007-298", 1);
    g.playerOne.activate(g.id("p1", equipment, "board"), 0, {
      targets: [[g.id("p1", warrior, "board")]],
    });
    g.settle({ showdown: true });
    expect(g.card(g.id("p1", equipment, "board")).attachedTo?.id).toBe(
      g.id("p1", warrior, "board"),
    );
  });
  it("resets activation history each turn", () => {
    const g = setup();
    g.act("p1", action(g));
    g.settle({ showdown: true });
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle({ showdown: true });
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn).toBe(0);
    g.act("p1", action(g));
    g.settle({ showdown: true });
    expect(g.playerOne.state.gearAbilitiesFinalizedThisTurn).toBe(1);
  });
});
