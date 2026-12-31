import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { Action, PlayerId } from "./index.ts";
const vex = "sfd-146-221",
  ezreal = "sfd-149-221",
  bellows = "sfd-080-221",
  frigid = "sfd-066-221",
  portal = "sfd-078-221",
  mech = "ogn-088-298";
const mind = "ogn-089-298",
  chaos = "ogn-166-298";
type Side = "friendly" | "enemy" | "both";
function setup(p: PlayerId, side: Side, copies: number, withPortal = false) {
  const q = p === "p1" ? "p2" : "p1";
  const resources = () =>
    [mind, chaos].flatMap((cardId) => Array.from({ length: 15 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [p]: {
        hand: [bellows, frigid],
        board: [
          ...resources(),
          ...Array.from({ length: copies }, () => ({ cardId: ezreal })),
          { cardId: side === "enemy" ? "ogn-219-298" : vex },
          ...(withPortal ? [{ cardId: portal }] : []),
        ],
      },
      [q]: {
        board: [
          ...resources(),
          { cardId: mech, location: "battlefield:0" },
          ...(side === "friendly" ? [] : [{ cardId: vex, location: "battlefield:0" }]),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  if (withPortal) {
    g.power(p, mind);
    g.act(p, { type: "activate", card: g.id(p, portal, "board"), ability: 0 });
    g.resolveChain();
  }
  g.act(p, {
    type: "move",
    cards: [g.id(p, side === "enemy" ? "ogn-219-298" : vex, "board")],
    destination: "battlefield:0",
  });
  expect(g.state.showdown).toMatchObject({ combat: true, attacker: p });
  return { g, q, victim: g.id(q, mech, "board") };
}
function reject(g: RiftboundTestEngine, p: PlayerId, action: Action, message: string) {
  const before = g.state,
    result = g.attempt(p, action);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toContain(message);
  expect(result.state).toEqual(before);
  expect(g.state).toEqual(before);
}
// Core 356.2–356.4: explicit totals are independent expected values, not a second cost calculator.
const cases: readonly [Side, number, number, number, number][] = [
  // Vex side, Ezreals, optional discount allocated to Power, total Energy, total Power.
  ["friendly", 1, 0, 1, 1],
  ["friendly", 1, 1, 1, 0],
  ["friendly", 3, 0, 1, 1],
  ["friendly", 3, 3, 1, 0],
  ["enemy", 1, 0, 2, 3],
  ["enemy", 1, 1, 3, 2],
  ["enemy", 3, 0, 2, 3],
  ["enemy", 3, 3, 3, 2],
  ["both", 1, 0, 1, 2],
  ["both", 1, 1, 2, 1],
  ["both", 3, 0, 1, 2],
  ["both", 3, 3, 2, 1],
];
describe("Unleashed component discounts before total cost modifications", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const [side, copies, allocation, energy, power] of cases)
      it(`${p}: ${side} Vex with ${copies} Ezreals and Repeat Power allocation ${allocation} costs ${energy} Energy and ${power} Power`, () => {
        const { g } = setup(p, side, copies);
        const action = {
          type: "play" as const,
          card: g.id(p, bellows, "hand"),
          repeat: [0],
          optionalCostPower: [allocation],
          targets: [[], []],
        };
        g.energy(p, energy - 1);
        if (power) g.power(p, mind, power);
        reject(g, p, action, "Insufficient energy");
        g.energy(p, 1);
        g.act(p, action);
        expect(g.state.players[p].energy).toBe(0);
        expect(g.state.players[p].power.mind ?? 0).toBe(0);
        expect(g.state.chain).toHaveLength(1);
        g.resolveChain();
        expect(g.state.players[p].played).toBe(1);
      });
    it(`${p}'s surplus Ezreal Power discount cannot reduce base Power or the enemy Vex increase`, () => {
      const { g } = setup(p, "enemy", 3);
      const action = {
        type: "play" as const,
        card: g.id(p, bellows, "hand"),
        repeat: [0],
        optionalCostPower: [3],
        targets: [[], []],
      };
      g.energy(p, 3);
      g.power(p, mind, 1);
      reject(g, p, action, "Insufficient or wrong-domain power");
      g.power(p, chaos, 1); // Universal enemy tax accepts Chaos; Bellows' printed Power remains Mind.
      g.act(p, action);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.players[p].power.mind).toBe(0);
      expect(g.state.players[p].power.chaos).toBe(0);
    });
    for (const copies of [1, 3])
      it(`${p}'s ${copies} Ezreals reduce Frigid Touch's Repeat before Vex, without spilling below its base or total minimum`, () => {
        const { g, victim } = setup(p, "friendly", copies);
        const energy = copies === 1 ? 2 : 1;
        g.energy(p, energy);
        g.act(p, {
          type: "play",
          card: g.id(p, frigid, "hand"),
          repeat: [0],
          targets: [[victim], [victim]],
        });
        expect(g.state.players[p].energy).toBe(0);
        expect(g.state.players[p].power.mind ?? 0).toBe(0);
        g.resolveChain();
        expect(g.state.cards[victim].modifiers.filter((m) => m.amount === -2)).toHaveLength(2);
        expect(g.state.players[p].played).toBe(1);
      });
    it(`${p}'s Ezreals cannot discount the enemy Vex tax when no optional cost is chosen`, () => {
      const { g, victim } = setup(p, "enemy", 3);
      const action = { type: "play" as const, card: g.id(p, frigid, "hand"), targets: [[victim]] };
      g.energy(p, 3);
      reject(g, p, action, "Insufficient or wrong-domain power");
      g.power(p, chaos);
      g.act(p, action);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.players[p].power.chaos).toBe(0);
    });
    it(`${p}'s printed and Portal-granted Repeat costs each floor independently before Vex, including JSON`, () => {
      const { g, victim } = setup(p, "friendly", 2, true);
      g.energy(p, 1);
      const action = {
        type: "play" as const,
        card: g.id(p, bellows, "hand"),
        repeat: [1, 0],
        optionalCostPower: [1, 1],
        targets: [[victim], [victim], [victim]],
      };
      const json = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
      g.act(p, action);
      expect(json.ok).toBe(true);
      expect(json.state).toEqual(g.state);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.players[p].power.mind ?? 0).toBe(0);
      g.resolveChain();
      expect(g.state.cards[victim].damage).toBe(3);
      expect(g.state.players[p].played).toBe(1);
    });
  }
});
