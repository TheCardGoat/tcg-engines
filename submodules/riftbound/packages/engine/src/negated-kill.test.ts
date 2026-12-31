import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might } from "./index.ts";
import type { Action, PlayerId } from "./index.ts";
const guard = "ogn-219-298",
  otherUnit = "ogn-218-298",
  blade = "ogn-213-298",
  hourglass = "ogn-077-298",
  spark = "ogs-022-024",
  patron = "ogn-208-298",
  deathgrip = "sfd-163-221",
  retreat = "ogn-104-298",
  chrono = "rad-140-167";
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const original = definitions.getGameplayCard;
afterEach(() => vi.restoreAllMocks());
function protect() {
  // Vendetta FAQ #34 explicitly posits a hypothetical unit reading "I can't be killed."
  // Keep all real printed definitions and imported gallery evidence unchanged.
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === guard
      ? { ...original(id), behavior: { effects: [], cannotBeKilled: true } }
      : original(id),
  );
}
function setup(p: PlayerId, actor: PlayerId = other(p), glass = false) {
  protect();
  const q = other(p),
    resources = () => runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [p]: {
        hand: [retreat, chrono, deathgrip, patron],
        board: [
          ...resources(),
          { cardId: guard, location: "battlefield:0" },
          { cardId: otherUnit },
          ...(glass ? [{ cardId: hourglass }] : []),
        ],
      },
      [q]: { hand: [blade, spark], board: resources() },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (actor === "p2") g.act("p1", { type: "endTurn" });
  return { g, q, target: g.id(p, guard, "board"), ally: g.id(p, otherUnit, "board") };
}
function fund(g: RiftboundTestEngine, p: PlayerId, id: string) {
  const c = definitions.getGameplayCard(id).cost;
  g.energy(p, c.energy);
  if (c.power)
    g.power(
      p,
      runes.find((r) => definitions.getGameplayCard(r).domains.includes(c.domains[0]))!,
      c.power,
    );
}
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100 && g.state.chain.length && !g.state.prompt; n++) g.pass();
}
function reject(g: RiftboundTestEngine, p: PlayerId, action: Action) {
  const before = g.state,
    r = g.attempt(p, action);
  expect(r.ok).toBe(false);
  expect(r.state).toEqual(before);
  expect(g.state).toEqual(before);
}
describe("negated kill versus ignored linked instructions", () => {
  for (const p of ["p1", "p2"] as const)
    it(`${p}'s hypothetical unkillable unit survives Hidden Blade while its controller still draws two`, () => {
      const { g, q, target } = setup(p),
        before = g.state.players[p].deck.length;
      fund(g, q, blade);
      g.act(q, { type: "play", card: g.id(q, blade, "hand"), targets: [[target]] });
      settle(g);
      expect(g.state.cards[target].zone).toBe("board");
      expect(g.state.players[p].deck).toHaveLength(before - 2);
      expect(
        g.state.events.filter(
          (e) => (e.type === "killed" || e.type === "deathReplaced") && e.card === target,
        ),
      ).toEqual([]);
    });
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s kill prohibition does not consume Hourglass or produce a replacement event`, () => {
      const { g, q, target } = setup(p, other(p), true),
        glass = g.id(p, hourglass, "board"),
        before = g.state.players[p].deck.length;
      fund(g, q, blade);
      g.act(q, { type: "play", card: g.id(q, blade, "hand"), targets: [[target]] });
      settle(g);
      expect(g.state.cards[target].zone).toBe("board");
      expect(g.state.cards[glass].zone).toBe("board");
      expect(g.state.prompt).toBeUndefined();
      expect(g.state.events.filter((e) => e.type === "deathReplaced")).toEqual([]);
      expect(g.state.players[p].deck).toHaveLength(before - 2);
    });
    it(`${p}'s prohibited kill does not satisfy Deathgrip's if-you-do instruction but its independent draw executes`, () => {
      const { g, target, ally } = setup(p, p),
        before = might(g.state, g.state.cards[ally]),
        deck = g.state.players[p].deck.length;
      fund(g, p, deathgrip);
      g.act(p, { type: "play", card: g.id(p, deathgrip, "hand"), targets: [[target], [ally]] });
      settle(g);
      expect(g.state.cards[target].zone).toBe("board");
      expect(might(g.state, g.state.cards[ally])).toBe(before);
      expect(g.state.players[p].deck).toHaveLength(deck - 1);
    });
    it(`${p}'s protected unit cannot pay a kill cost while a normal unit remains a legal payment`, () => {
      const { g, target, ally } = setup(p, p);
      fund(g, p, patron);
      const action = { type: "play" as const, card: g.id(p, patron, "hand") };
      reject(g, p, { ...action, costs: [[target]] });
      g.act(p, { ...action, costs: [[ally]] });
      expect(g.state.cards[target].zone).toBe("board");
      expect(g.state.cards[ally].zone).toBe("trash");
      expect(g.state.cards[action.card].zone).toBe("board");
    });
    it(`${p}'s unit can have lethal damage without a cleanup loop or death event`, () => {
      const { g, q, target } = setup(p);
      fund(g, q, spark);
      g.act(q, { type: "play", card: g.id(q, spark, "hand"), targets: [[target]] });
      settle(g);
      expect(g.state.cards[target]).toMatchObject({ zone: "board", damage: 8 });
      expect(g.state.prompt).toBeUndefined();
      fund(g, q, blade);
      g.act(q, { type: "play", card: g.id(q, blade, "hand"), targets: [[target]] });
      settle(g);
      expect(g.state.cards[target]).toMatchObject({ zone: "board", damage: 8 });
      expect(g.state.events.filter((e) => e.type === "killed" && e.card === target)).toEqual([]);
    });
    it(`${p}'s kill prohibition does not stop returning the unit to hand`, () => {
      const { g, target } = setup(p, p);
      fund(g, p, retreat);
      g.act(p, { type: "play", card: g.id(p, retreat, "hand"), targets: [[target]] });
      settle(g);
      expect(g.state.cards[target].zone).toBe("hand");
    });
    it(`${p}'s kill prohibition does not stop Chronobreak banishment and owner replay`, () => {
      const { g, target } = setup(p, p);
      fund(g, p, chrono);
      g.power(p, runes[1]);
      g.act(p, {
        type: "play",
        card: g.id(p, chrono, "hand"),
        additionalPower: 1,
        targets: [[target]],
      });
      settle(g);
      expect(g.state.prompt).toMatchObject({
        type: "finalizePlay",
        player: p,
        pending: { card: target },
      });
      const action = { type: "play" as const, card: target, location: `${p}:base` as const },
        json = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
      g.act(p, action);
      expect(json.ok && json.state).toEqual(g.state);
      expect(g.state.cards[target].zone).toBe("board");
    });
  }
});
