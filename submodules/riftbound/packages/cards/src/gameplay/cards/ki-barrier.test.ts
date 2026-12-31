import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const barrier = "ven-126-166",
  hit = "ogn-005-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [barrier, barrier, hit, hit, hit],
        board: [
          ...Array.from({ length: 16 }, () => ({ cardId: rune })),
          { cardId: big },
          { cardId: big },
        ],
      },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function protect(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(2);
  g.playerOne.power(rune);
  const action = { type: "play" as const, card: g.id("p1", barrier, "hand"), targets: [[id]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
}
function damage(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(4);
  g.playerOne.play(g.id("p1", hit, "hand"), { targets: [[id]] });
  g.settle();
}
describe("Ki Barrier", () => {
  it("lets the affected player choose which allowance is consumed", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    protect(g, id);
    protect(g, id);
    damage(g, id);
    const prompt = g.state.prompt;
    expect(prompt?.type).toBe("damageReplacement");
    if (prompt?.type !== "damageReplacement") throw new Error("Missing replacement choice");
    const action = { type: "chooseDamageReplacement" as const, replacement: prompt.options[1].id };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle();
    expect(g.card(id).damage).toBe(0);
    expect(g.card(id).nextDamagePreventions?.map((entry) => entry.remaining)).toEqual([7, 4]);
  });

  it("prevents seven damage cumulatively, then allows the excess through", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    protect(g, id);
    for (const remaining of [4, 1]) {
      damage(g, id);
      expect(g.card(id).damage).toBe(0);
      expect(g.card(id).nextDamagePreventions?.[0].remaining).toBe(remaining);
    }
    damage(g, id);
    expect(g.card(id).damage).toBe(2);
    expect(g.card(id).nextDamagePreventions).toEqual([]);
  });
  it("expires unused protection at turn end", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    protect(g, id);
    g.playerOne.endTurn();
    g.settle();
    expect(g.card(id).nextDamagePreventions).toEqual([]);
  });
  it("allows lethal over-assignment and sends remaining combat damage onward", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    protect(g, id);
    const attackers = Object.values(g.state.cards)
        .filter((c) => c.cardId === big && c.zone === "board")
        .map((c) => c.id),
      other = Object.values(g.state.cards).find(
        (c) => c.cardId === unit && c.zone === "board" && c.id !== id,
      )!.id;
    g.playerOne.move(attackers, "battlefield:0");
    for (let i = 0; i < 30 && !g.state.prompt; i++) g.pass();
    expect(g.state.prompt).toMatchObject({ type: "damage", amount: 16 });
    g.playerOne.assignDamage([id, other]);
    expect(g.state.showdown?.assignments.p1).toMatchObject({ [id]: 4, [other]: 5 });
    expect(g.card(id).nextDamagePreventions).toEqual([]);
  });
});
