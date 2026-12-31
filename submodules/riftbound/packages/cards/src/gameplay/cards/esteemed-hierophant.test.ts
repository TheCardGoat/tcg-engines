import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const hier = "ven-025-166",
  ray = "ogn-009-298",
  rune = "ogn-007-298",
  sky = "ven-060-166",
  gear = "unl-138-219",
  unit = "ogn-219-298";
function setup(count = 7, friendly = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [ray, gear],
        board: [
          { cardId: sky },
          { cardId: unit },
          ...(friendly ? [{ cardId: hier, location: "battlefield:0" as const }] : []),
          ...Array.from({ length: count }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          ...(!friendly ? [{ cardId: hier, location: "battlefield:0" as const }] : []),
          ...Array.from({ length: count }, () => ({ cardId: rune, ready: false })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Esteemed Hierophant", () => {
  it.each([6, 7, 8])("prevents enemy spell damage only at seven controlled runes (%i)", (count) => {
    const g = setup(count),
      target = g.id("p2", hier, "board");
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    const action = { type: "play" as const, card: g.id("p1", ray, "hand"), targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ showdown: true });
    expect(g.card(target).damage).toBe(count >= 7 ? 0 : 3);
    expect(g.state.events.some((e) => e.type === "damagePrevented" && e.card === target)).toBe(
      count >= 7,
    );
  });
  it("rechecks the rune threshold when pending damage resolves", () => {
    const g = setup(),
      target = g.id("p2", hier, "board");
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", ray, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.power(rune);
    g.settle({ showdown: true });
    expect(g.card(target).damage).toBe(3);
    expect(g.state.events.some((e) => e.type === "damagePrevented" && e.card === target)).toBe(
      false,
    );
  });
  it("prevents damage from an enemy activated ability", () => {
    const g = setup(),
      target = g.id("p2", hier, "board");
    g.playerOne.energy(1);
    g.playerOne.activate(g.id("p1", sky, "board"), 0, {
      targets: [[target]],
      costs: [[g.id("p1", gear, "hand")]],
    });
    g.settle({ showdown: true });
    expect(g.card(target).damage).toBe(0);
    expect(
      g.state.events.some(
        (e) => e.type === "damagePrevented" && e.card === target && e.amount === 4,
      ),
    ).toBe(true);
  });
  it("does not prevent friendly spell damage at seven remaining runes", () => {
    const g = setup(8, true),
      target = g.id("p1", hier, "board");
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", ray, "hand"), { targets: [[target]] });
    g.settle({ showdown: true });
    expect(g.card(target).damage).toBe(3);
  });
  it("still receives combat damage", () => {
    const g = setup(),
      target = g.id("p2", hier, "board");
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    g.settle({ showdown: true });
    expect(g.state.prompt?.type).toBe("damage");
    g.playerOne.assignDamage([target]);
    expect(g.state.showdown?.assignments.p1?.[target]).toBe(4);
  });
});
