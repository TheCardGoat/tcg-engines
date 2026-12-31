import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerId } from "./index.ts";
const counter = "ogn-083-298",
  unit = "ogn-219-298",
  runes = [
    "ogn-007-298",
    "ogn-042-298",
    "ogn-089-298",
    "ogn-126-298",
    "ogn-166-298",
    "ogn-214-298",
  ];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
const original = definitions.getGameplayCard,
  overrides = new Map<string, GameplayCard>();
function hypothetical(behavior: CardBehavior) {
  overrides.set(counter, { ...original(counter), behavior });
  vi.spyOn(definitions, "getGameplayCard").mockImplementation(
    (id) => overrides.get(id) ?? original(id),
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  overrides.clear();
});
function setup(p: PlayerId, card: string) {
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [p]: { hand: [card, unit], trash: [unit], board: resources() },
      [other(p)]: { hand: [counter], board: resources() },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") g.act("p1", { type: "endTurn" });
  return g;
}
function fund(g: RiftboundTestEngine, p: PlayerId, card: string) {
  const cost = getGameplayCard(card).cost;
  g.energy(p, cost.energy);
  if (cost.power)
    g.power(
      p,
      runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
      cost.power,
    );
}
// Core 383: native "when you play" abilities finalize independently and allow reactions.
// Isolated Reaction fixtures supply a generic ability counter or source-return response.
describe("Kennen and Endless Riches independent play triggers", () => {
  for (const p of ["p1", "p2"] as const)
    for (const card of ["ven-113-166", "ven-022-166"]) {
      it(`${p}'s ${card} can have its play trigger countered without losing its body`, () => {
        hypothetical({
          timing: "reaction",
          targets: [{ kind: "chain", relation: "enemy" }],
          effects: [{ type: "counter", to: { target: 0 } }],
        });
        const g = setup(p, card),
          source = g.id(p, card, "hand"),
          hand = g.state.players[p].hand.filter((id) => id !== source),
          trash = [...g.state.players[p].trash],
          deck = [...g.state.players[p].deck];
        fund(g, p, card);
        g.act(p, { type: "play", card: source });
        expect(g.state.cards[source].zone).toBe("board");
        expect(g.state.chain).toHaveLength(1);
        expect(g.state.chain[0].spell).toBeUndefined();
        expect(g.state.chain[0].source.cardId).toBe(card);
        expect(g.state.players[p].hand).toEqual(hand);
        expect(g.state.players[p].trash).toEqual(trash);
        expect(g.state.players[p].deck).toEqual(deck);
        expect(g.state.players[p].burnedThisTurn ?? 0).toBe(0);
        g.pass();
        fund(g, other(p), counter);
        g.act(other(p), {
          type: "play",
          card: g.id(other(p), counter, "hand"),
          targets: [[g.state.chain[0].id]],
        });
        g.resolveChain();
        expect(g.state.cards[source].zone).toBe("board");
        expect(g.state.players[p].burnedThisTurn ?? 0).toBe(0);
        expect(g.state.players[p].hand).toEqual(hand);
        expect(g.state.players[p].trash).toEqual(trash);
        expect(g.state.players[p].deck).toEqual(deck);
      });
      it(`${p}'s ${card} play trigger still executes after its source leaves in reaction`, () => {
        hypothetical({
          timing: "reaction",
          targets: [{ oneOf: [{ kind: "unit" }, { kind: "gear" }], relation: "enemy" }],
          effects: [{ type: "return", to: { target: 0 } }],
        });
        const g = setup(p, card),
          source = g.id(p, card, "hand");
        fund(g, p, card);
        g.act(p, { type: "play", card: source });
        g.pass();
        fund(g, other(p), counter);
        const action = {
          type: "play" as const,
          card: g.id(other(p), counter, "hand"),
          targets: [[source]],
        };
        const json = applyAction(JSON.parse(JSON.stringify(g.state)), other(p), action);
        expect(json.ok).toBe(true);
        g.act(other(p), action);
        if (json.ok) expect(json.state).toEqual(g.state);
        g.resolveChain();
        expect(g.state.players[p].burnedThisTurn).toBe(card === "ven-022-166" ? 7 : 2);
        expect(g.state.cards[source].zone).toBe(card === "ven-022-166" ? "banished" : "hand");
        if (card === "ven-022-166") expect(g.state.players[p].hand).toEqual([]);
      });
    }
});
