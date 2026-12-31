import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Action, PlayerId } from "./index.ts";
const rogue = "ven-139-166",
  unit = "ogn-219-298",
  flash = "ogs-011-024";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
const resources = () => runes.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100 && g.state.chain.length && !g.state.prompt; n++) g.pass();
}
function close(g: RiftboundTestEngine) {
  settle(g);
  for (let n = 0; n < 3 && g.state.showdown && !g.state.showdown.combat; n++) g.pass();
}
function reject(g: RiftboundTestEngine, p: PlayerId, action: Action) {
  const before = g.state,
    r = g.attempt(p, action);
  expect(r.ok).toBe(false);
  expect(r.state).toEqual(before);
  expect(g.state).toEqual(before);
}
function setup(
  p: PlayerId,
  ownTurn = true,
  empowered = false,
  field = "ogn-278-298",
  legend = rogue,
  noncombat = false,
) {
  const q = other(p),
    g = new RiftboundTestEngine(
      {
        [p]: { legend, hand: [flash], board: [...resources(), { cardId: unit }, { cardId: unit }] },
        [q]: {
          board: [
            ...resources(),
            {
              cardId: unit,
              ...(ownTurn && !noncombat ? { location: "battlefield:0" as const } : {}),
            },
          ],
        },
      },
      [field, "ogn-278-298"],
    );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  const leader = g.id(p, legend, "legend"),
    target = g.ids(p, unit, "board")[0],
    spare = g.ids(p, unit, "board")[1],
    enemy = g.id(q, unit, "board");
  if (empowered) {
    g.energy(p, 3);
    g.power(p, runes[2]);
    g.act(p, { type: "activate", card: leader, ability: g.abilityId(leader, "empower") });
    settle(g);
    expect(g.state.cards[leader].empowermentCount).toBe(1);
  }
  g.act(p, { type: "move", cards: [target], destination: "battlefield:0" });
  if (!ownTurn) {
    close(g);
    g.act(p, { type: "endTurn" });
    g.act(q, { type: "move", cards: [enemy], destination: "battlefield:0" });
    g.pass();
  }
  return { g, leader, target, spare, enemy };
}
// Core 135.2.b.5.b: the outer own-turn clause scopes both instructions;
// the inner Empowered clause scopes only readying. This is the rule's named printed example.
describe("Rogue Assassin conditional clause scope", () => {
  for (const p of ["p1", "p2"] as const)
    for (const ownTurn of [true, false])
      for (const empowered of [false, true])
        it(`${p}: own turn ${ownTurn}, empowered ${empowered} gates moving and readying independently`, () => {
          const { g, leader, target, spare, enemy } = setup(p, ownTurn, empowered);
          expect(g.state.showdown?.focus).toBe(p);
          expect(g.state.cards[target].ready).toBe(false);
          // A normal if-clause gates execution, not finalization-time target selection.
          for (const targets of [[[]], [[spare]], [[enemy]]])
            reject(g, p, { type: "activate", card: leader, ability: 1, targets });
          expect(g.state.cards[leader].ready).toBe(true);
          const action = {
            type: "activate" as const,
            card: leader,
            ability: 1,
            targets: [[target]],
          };
          expect([...suggestedActions(g.state, p)]).toContainEqual(expect.objectContaining(action));
          g.act(p, action);
          expect(g.state.cards[leader].ready).toBe(false);
          settle(g);
          expect(g.state.cards[target].location).toBe(ownTurn ? `${p}:base` : "battlefield:0");
          expect(g.state.cards[target].ready).toBe(ownTurn && empowered);
          expect(
            g.state.events.filter((e) => e.type === "moved" && e.card === target),
          ).toHaveLength(ownTurn ? 2 : 1);
        });
  for (const p of ["p1", "p2"] as const)
    for (const empowered of [false, true])
      it(`${p}'s Vilemaw-negated movement still allows the independent ready instruction when empowered ${empowered}`, () => {
        const { g, leader, target } = setup(p, true, empowered, "ogn-295-298");
        g.act(p, { type: "activate", card: leader, ability: 1, targets: [[target]] });
        settle(g);
        expect(g.state.cards[target].location).toBe("battlefield:0");
        expect(g.state.cards[target].ready).toBe(empowered);
      });
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s reaction move out of the showdown makes both linked instructions mistarget`, () => {
      const { g, leader, target } = setup(p, true, true);
      g.act(p, { type: "activate", card: leader, ability: 1, targets: [[target]] });
      const cost = getGameplayCard(flash).cost;
      g.energy(p, cost.energy);
      if (cost.power)
        g.power(
          p,
          runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
          cost.power,
        );
      g.act(p, { type: "play", card: g.id(p, flash, "hand"), targets: [[target]] });
      settle(g);
      expect(g.state.cards[target]).toMatchObject({ location: `${p}:base`, ready: false });
    });
    it(`${p} can withdraw and ready a unit in a non-combat showdown`, () => {
      const { g, leader, target } = setup(p, true, true, "ogn-278-298", rogue, true);
      expect(g.state.showdown?.combat).toBe(false);
      const action = { type: "activate" as const, card: leader, ability: 1, targets: [[target]] },
        restored = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
      g.act(p, action);
      expect(restored.ok && restored.state).toEqual(g.state);
      settle(g);
      expect(g.state.cards[target]).toMatchObject({ location: `${p}:base`, ready: true });
    });
  }
});
