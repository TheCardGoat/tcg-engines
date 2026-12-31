import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const riven = "ven-041-166",
  gear = "ven-073-166",
  rune = "ogn-126-298",
  enemy = "ogn-088-298",
  attachSpell = "sfd-011-221";
function setup(count = 2) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [attachSpell],
        board: [
          { cardId: riven },
          { cardId: "ogn-219-298" },
          ...Array.from({ length: count + 1 }, () => ({ cardId: gear })),
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: enemy, location: "battlefield:0" }, { cardId: enemy }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function equip(g: RiftboundTestEngine, count: number) {
  const ids = Object.values(g.state.cards)
    .filter((c) => c.cardId === gear)
    .map((c) => c.id);
  for (const id of ids.slice(0, count)) {
    g.playerOne.power(rune);
    g.playerOne.activate(id, 0, { targets: [[g.id("p1", riven, "board")]] });
    g.settle({ triggerOrder: "listed" });
  }
  return ids;
}
function attack(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", riven, "board")], "battlefield:0");
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt?.type).toBe("targets");
  return Object.values(g.state.cards).find(
    (c) => c.cardId === enemy && c.location === "battlefield:0",
  )!.id;
}
describe("Riven, Shattered", () => {
  it.each([0, 1, 2])(
    "deals twice the number of attached Equipment (%i), excluding loose gear",
    (count) => {
      const g = setup(count);
      equip(g, count);
      const target = attack(g);
      const action = { type: "chooseTargets" as const, targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(target).damage).toBe(2 * count);
    },
  );
  it("rejects friendly units and enemies elsewhere", () => {
    const g = setup();
    attack(g);
    for (const id of [
      g.id("p1", riven, "board"),
      ...Object.values(g.state.cards)
        .filter((c) => c.cardId === enemy && c.location === "p2:base")
        .map((c) => c.id),
    ])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
  });
  it("recounts Equipment after detachment in response", () => {
    const g = setup(1),
      [equipment] = equip(g, 1),
      target = attack(g);
    g.playerOne.chooseTargets([[target]]);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", attachSpell, "hand"), {
      targets: [[g.id("p1", riven, "board")], [equipment]],
    });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseOption(1);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(equipment).attachedTo).toBeUndefined();
    expect(g.card(target).damage).toBe(0);
  });
  it("offers Weaponmaster's discounted Equip after play", () => {
    const calm = "ogn-042-298",
      g = new RiftboundTestEngine({
        p1: {
          hand: [riven],
          board: [{ cardId: gear }, ...Array.from({ length: 4 }, () => ({ cardId: calm }))],
        },
      });
    g.playerOne.energy(3);
    g.playerOne.power(calm);
    const id = g.id("p1", riven, "hand"),
      equipment = g.id("p1", gear, "board");
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[equipment]], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 0, power: 0 } }],
    });
    g.playerOne.payEquip({ pay: true, ability: 0 });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(equipment).attachedTo?.id).toBe(id);
  });
});
