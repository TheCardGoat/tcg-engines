import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const caitlyn = "ogn-068-298",
  front = "ogn-219-298",
  mech = "ogn-088-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
function setup(p: PlayerId, defending = false, middle = false) {
  const q = other(p),
    attacker = defending ? q : p;
  const g = new RiftboundTestEngine(
    {
      [p]: {
        hand: ["ogn-057-298", "unl-007-219"],
        board: [
          ...runes.flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId }))),
          { cardId: mech, ...(defending ? { location: "battlefield:0" as const } : {}) },
        ],
      },
      [q]: {
        board: [front, caitlyn, caitlyn, ...(middle ? ["ogn-052-298"] : [])].map((cardId) => ({
          cardId,
          ...(!defending ? { location: "battlefield:0" as const } : {}),
        })),
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (attacker === "p2") g.act("p1", { type: "endTurn" });
  const ordinary = g.id(q, front, "board"),
    backs = g.ids(q, caitlyn, "board"),
    source = g.id(p, mech, "board");
  return {
    g,
    q,
    ordinary,
    backs,
    source,
    attack(this: void) {
      g.act(attacker, {
        type: "move",
        cards: defending ? [ordinary, ...backs] : [source],
        destination: "battlefield:0",
      });
      g.pass();
      g.pass();
      expect(g.state.prompt).toMatchObject({ type: "damage", player: attacker });
    },
  };
}
function reject(g: RiftboundTestEngine, p: PlayerId, order: string[]) {
  const before = g.state,
    result = g.attempt(p, { type: "assignDamage", order });
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toContain("Tank-first and Backline-last");
  expect(g.state).toEqual(before);
  expect(result.state).toEqual(before);
}
describe("Core 826: Backline groups", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const reverse of [false, true])
      it(`${p} can choose either Backline first within the last group (reverse=${reverse})`, () => {
        const { g, q, ordinary, backs, source, attack } = setup(p);
        if (reverse) backs.reverse();
        attack();
        reject(g, p, [backs[0], ordinary, backs[1]]);
        reject(g, p, [...backs, ordinary]);
        g.act(p, { type: "assignDamage", order: [ordinary, ...backs] });
        expect(g.state.showdown?.assignments[p]).toEqual({
          [ordinary]: 4,
          [backs[0]]: 3,
          [backs[1]]: 1,
        });
        g.act(q, { type: "assignDamage", order: [source] });
        expect(g.state.cards[ordinary].zone).toBe("trash");
        expect(g.state.cards[backs[0]].zone).toBe("trash");
        expect(g.state.cards[backs[1]]).toMatchObject({ zone: "board", damage: 0 });
        expect(g.state.events).toContainEqual(
          expect.objectContaining({ type: "combatDamage", card: backs[1], amount: 1 }),
        );
      });
    it(`${p} assigns damage to Tank, ordinary, then multiple Backline groups`, () => {
      const { g, q, ordinary, backs, attack } = setup(p, false, true);
      const middle = g.id(q, "ogn-052-298", "board");
      g.energy(p, 2);
      g.act(p, { type: "play", card: g.id(p, "ogn-057-298", "hand"), targets: [[ordinary]] });
      g.resolveChain();
      attack();
      expect(might(g.state, g.state.cards[ordinary])).toBe(7);
      reject(g, p, [middle, ordinary, ...backs]);
      reject(g, p, [ordinary, backs[0], middle, backs[1]]);
      g.act(p, { type: "assignDamage", order: [ordinary, middle, ...backs] });
      expect(g.state.showdown?.assignments[p]).toEqual({
        [ordinary]: 7,
        [middle]: 1,
        [backs[0]]: 0,
        [backs[1]]: 0,
      });
    });
    it(`${p} must respect multiple Backline units when assigning as the defender too`, () => {
      const { g, q, ordinary, backs, source, attack } = setup(p, true);
      attack();
      g.act(q, { type: "assignDamage", order: [source] });
      expect(g.state.prompt).toMatchObject({ type: "damage", player: p });
      reject(g, p, [backs[1], ordinary, backs[0]]);
      g.act(p, { type: "assignDamage", order: [ordinary, ...backs] });
      expect(g.state.cards[ordinary].zone).toBe("trash");
      expect(g.state.cards[backs[0]].zone).toBe("trash");
      expect(g.state.cards[backs[1]]).toMatchObject({ zone: "board", damage: 0 });
      expect(g.state.events).toContainEqual(
        expect.objectContaining({ type: "combatDamage", card: backs[1], amount: 1 }),
      );
    });
    it(`${p}'s targeted Smite ignores combat-only Backline ordering`, () => {
      const { g, ordinary, backs } = setup(p);
      g.energy(p, 2);
      g.power(p, runes[0]);
      g.act(p, { type: "play", card: g.id(p, "unl-007-219", "hand"), targets: [[backs[0]]] });
      g.resolveChain();
      expect(g.state.cards[backs[0]].zone).toBe("banished");
      expect(g.state.cards[ordinary]).toMatchObject({ zone: "board", damage: 0 });
      expect(g.state.cards[backs[1]]).toMatchObject({ zone: "board", damage: 0 });
    });
    it(`${p}'s suggested Backline order remains legal after JSON continuation`, () => {
      const { g, ordinary, backs, attack } = setup(p);
      attack();
      const action = [...suggestedActions(g.state, p)].find((a) => a.type === "assignDamage");
      expect(action).toMatchObject({ type: "assignDamage", order: [ordinary, ...backs] });
      if (!action) throw Error("Missing damage action");
      const restored = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
      g.act(p, action);
      expect(restored.ok).toBe(true);
      expect(restored.state).toEqual(g.state);
    });
  }
});
