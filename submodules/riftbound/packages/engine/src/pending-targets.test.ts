import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Action, PlayerId } from "./index.ts";
const originalCard = definitions.getGameplayCard;
afterEach(() => vi.restoreAllMocks());
const future = "ogn-115-298",
  stupefy = "ogn-095-298",
  unit = "ogn-219-298";
const runeIds = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
const resources = () => runeIds.flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100 && g.state.chain.length && !g.state.prompt; n++) g.pass();
}
function fund(g: RiftboundTestEngine, p: PlayerId, id: string) {
  const c = getGameplayCard(id).cost;
  g.energy(p, c.energy);
  if (c.power)
    g.power(p, runeIds.find((r) => getGameplayCard(r).domains.includes(c.domains[0]))!, c.power);
}
function reject(g: RiftboundTestEngine, p: PlayerId, action: Action) {
  const before = g.state,
    r = g.attempt(p, action);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.error).toMatch(/Illegal.*target/i);
  expect(r.state).toEqual(before);
  expect(g.state).toEqual(before);
}
function setup(p: PlayerId, first: string, second = stupefy) {
  const q = other(p),
    g = new RiftboundTestEngine(
      {
        [p]: {
          hand: [future],
          board: [...resources(), { cardId: unit }],
          deck: [...(p === "p2" ? [unit] : []), second, ...Array<string>(12).fill(unit)],
        },
        [q]: {
          hand: [first],
          board: [...resources(), { cardId: unit }],
          deck: [first, ...Array<string>(12).fill(unit)],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  const pCard = g.state.players[p].deck[0],
    qCard = g.state.players[q].deck[0];
  fund(g, p, future);
  g.act(p, { type: "play", card: g.id(p, future, "hand") });
  settle(g);
  g.act(p, { type: "chooseCards", cards: [pCard] });
  g.act(q, { type: "chooseCards", cards: [qCard] });
  expect(g.state.prompt).toMatchObject({
    type: "finalizePlay",
    player: q,
    pending: { card: qCard },
  });
  expect(g.state.pendingPlays?.map((play) => play.card)).toEqual([qCard, pCard]);
  return { g, q, pCard, qCard };
}
// Radiance Pending Item Target Legality and Core 355.9.a:
// Promising Future creates real pending cards, not finalized spell/ability targets.
describe("pending items are not legal spell or ability targets", () => {
  for (const p of ["p1", "p2"] as const)
    for (const counter of ["ogn-064-298", "ogn-080-298", "sfd-045-221"])
      it(`${p}'s Promising Future: ${counter} cannot choose a pending spell but can choose it once finalized`, () => {
        const { g, q, pCard, qCard } = setup(p, counter),
          pending = g.state.pendingPlays![1];
        fund(g, q, counter);
        const target =
          getGameplayCard(counter).behavior?.targets?.[0].kind === "chain" ? pending.id : pCard;
        reject(g, q, { type: "play", card: qCard, targets: [[target]] });
        expect([...suggestedActions(g.state, q)].filter((a) => a.type === "play")).toEqual([]);
        expect(g.state.cards[pCard].zone).toBe("chain");
        expect(g.state.cards[qCard].zone).toBe("chain");
        g.act(q, { type: "cancelPlay" });
        expect(g.state.cards[qCard].zone).toBe("banished");
        fund(g, p, stupefy);
        g.act(p, { type: "play", card: pCard, targets: [[g.id(q, unit, "board")]] });
        expect(g.state.pendingPlays ?? []).toEqual([]);
        expect(g.state.chain).toHaveLength(1);
        g.pass();
        const finalized =
            getGameplayCard(counter).behavior?.targets?.[0].kind === "chain"
              ? g.state.chain[0].id
              : pCard,
          action = {
            type: "play" as const,
            card: g.id(q, counter, "hand"),
            targets: [[finalized]],
          },
          restored = applyAction(JSON.parse(JSON.stringify(g.state)), q, action);
        g.act(q, action);
        expect(restored.ok && restored.state).toEqual(g.state);
        settle(g);
        if (counter === "ogn-080-298") {
          expect(g.state.prompt).toMatchObject({ type: "spellChoices", player: q });
          expect(g.state.chain[0].controller).toBe(q);
          g.act(q, { type: "keepChoices" });
          settle(g);
        }
        expect(g.state.cards[pCard].zone).toBe("trash");
      });
  for (const p of ["p1", "p2"] as const)
    it(`${p}'s pending unit is not a unit on the board while an earlier spell finalizes`, () => {
      const { g, q, pCard, qCard } = setup(p, stupefy, unit),
        target = g.id(p, unit, "board");
      fund(g, q, stupefy);
      reject(g, q, { type: "play", card: qCard, targets: [[pCard]] });
      expect(
        [...suggestedActions(g.state, q)].filter(
          (a) => a.type === "play" && a.targets?.flat().includes(pCard),
        ),
      ).toEqual([]);
      g.act(q, { type: "play", card: qCard, targets: [[target]] });
      expect(g.state.prompt).toMatchObject({
        type: "finalizePlay",
        player: p,
        pending: { card: pCard },
      });
      g.act(p, { type: "play", card: pCard });
      expect(g.state.cards[pCard].zone).toBe("board");
      expect(g.state.chain).toHaveLength(1);
      expect(g.state.cards[target].modifiers).toEqual([]);
      settle(g);
      expect(g.state.cards[target].modifiers).not.toEqual([]);
      expect(g.state.cards[pCard].modifiers).toEqual([]);
    });
  for (const p of ["p1", "p2"] as const)
    it(`${p}'s Add ability cannot choose a pending ability during finalization but can choose a finalized ability`, () => {
      // Isolated Core cost-payment boundary: printed cards do not currently provide
      // an Add reaction with a generic spell/ability target. No real definition is changed.
      const gear = "ogn-077-298";
      vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
        id === unit
          ? {
              ...originalCard(id),
              behavior: {
                effects: [],
                triggers: [
                  {
                    event: "play",
                    cost: { energy: 1, power: 0, domains: [] },
                    effects: [{ type: "draw", amount: 1 }],
                  },
                  { event: "play", effects: [{ type: "draw", amount: 1 }] },
                ],
              },
            }
          : id === gear
            ? {
                ...originalCard(id),
                behavior: {
                  effects: [],
                  activated: [
                    {
                      timing: "reaction",
                      targets: [{ kind: "chain" }],
                      effects: [{ type: "add", energy: 1 }],
                    },
                  ],
                },
              }
            : originalCard(id),
      );
      const g = new RiftboundTestEngine(
        { [p]: { hand: [unit], board: [...resources(), { cardId: gear }] } },
        ["ogn-278-298", "ogn-278-298"],
      );
      if (p === "p2") g.act("p1", { type: "endTurn" });
      fund(g, p, unit);
      g.act(p, { type: "play", card: g.id(p, unit, "hand") });
      const prompt = g.state.prompt;
      expect(prompt?.type).toBe("orderTriggers");
      if (prompt?.type !== "orderTriggers") throw Error("Expected simultaneous play abilities");
      g.act(p, { type: "orderTriggers", ids: prompt.ids });
      expect(g.state.prompt).toMatchObject({ type: "targets", player: p });
      const pending = g.state.triggers.find((t) => !t.ability.cost)!;
      const action = { type: "activate" as const, card: g.id(p, gear, "board"), ability: 0 };
      reject(g, p, { ...action, targets: [[pending.id]] });
      g.energy(p, 1);
      g.act(p, { type: "chooseTargets", targets: [], payCost: true });
      expect(g.state.chain).toHaveLength(2);
      const before = g.state.players[p].energy;
      g.act(p, { ...action, targets: [[g.state.chain[1].id]] });
      expect(g.state.players[p].energy).toBe(before + 1);
      expect(g.state.chain).toHaveLength(2);
      settle(g);
    });
});
