import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { Action, PlayerFixture, PlayerId } from "./index.ts";
const riches = "ven-022-166",
  consult = "ogn-083-298",
  dredge = "ven-049-166",
  brittle = "ven-003-166",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  glass = "ogn-077-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
function setup(p: PlayerId, own: PlayerFixture = {}, enemy: PlayerFixture = {}) {
  const resources = () => runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  const g = new RiftboundTestEngine(
    {
      [p]: { ...own, board: [...resources(), ...(own.board ?? [])] },
      [other(p)]: { ...enemy, board: [...resources(), ...(enemy.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (p === "p2") {
    g.act("p1", { type: "endTurn" });
    settle(g);
  }
  return g;
}
function settle(g: RiftboundTestEngine) {
  for (let n = 0; n < 100; n++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw Error("Unsettled");
}
function close(g: RiftboundTestEngine) {
  settle(g);
  for (let n = 0; n < 15 && g.state.showdown && !g.state.showdown.combat && !g.state.prompt; n++) {
    g.pass();
    settle(g);
  }
}
function fund(g: RiftboundTestEngine, p: PlayerId, id: string) {
  const cost = getGameplayCard(id).cost;
  g.energy(p, cost.energy);
  if (cost.power)
    g.power(
      p,
      runes.find((r) => getGameplayCard(r).domains.includes(cost.domains[0]))!,
      cost.power,
    );
}
function play(g: RiftboundTestEngine, p: PlayerId, id: string, targets: string[][] = []) {
  fund(g, p, id);
  g.act(p, { type: "play", card: g.id(p, id, "hand"), targets });
  settle(g);
}
function plays(g: RiftboundTestEngine, p: PlayerId, id: string) {
  return [...suggestedActions(g.state, p)].filter(
    (a): a is Extract<Action, { type: "play" }> => a.type === "play" && a.card === id,
  );
}
const originalCard = definitions.getGameplayCard;
const hypotheticalCards = new Map<string, GameplayCard>();
function hypothetical(id: string, behavior: CardBehavior) {
  hypotheticalCards.set(id, { ...originalCard(id), behavior });
  vi.spyOn(definitions, "getGameplayCard").mockImplementation(
    (id) => hypotheticalCards.get(id) ?? originalCard(id),
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  hypotheticalCards.clear();
});
// Official card metadata; Core 444 Skip, 829 Flow, 367-375 replacements and 423 Discard.
describe("Endless Riches printed play effect and trash permission", () => {
  for (const p of ["p1", "p2"] as const) {
    it(`${p} banishes their hand and trash before burning seven; deck cards enter trash`, () => {
      const g = setup(p, { hand: [riches, unit, gear], trash: [consult, dredge] });
      const source = g.id(p, riches, "hand"),
        old = [
          ...g.state.players[p].hand.filter((id) => id !== source),
          ...g.state.players[p].trash,
        ],
        top = g.state.players[p].deck.slice(0, 7);
      play(g, p, riches);
      expect(g.state.cards[source].zone).toBe("board");
      for (const id of old) expect(g.state.cards[id].zone).toBe("banished");
      expect(g.state.players[p].hand).toEqual([]);
      expect(g.state.players[p].trash).toEqual(top);
      expect(g.state.players[p].burnedThisTurn).toBe(7);
      const events = g.state.events.filter(
        (e) => e.source === source && ["banished", "burned"].includes(e.type),
      );
      expect(events.map((e) => e.type)).toEqual([
        ...old.map(() => "banished"),
        ...top.map(() => "burned"),
      ]);
      expect(g.state.players[other(p)].trash).toEqual([]);
      expect(g.state.players[p].discardedThisTurn ?? 0).toBe(0);
    });
    for (const card of [unit, gear, consult])
      it(`${p} plays ${card} from trash for printed cost and normal instructions`, () => {
        const g = setup(p, { trash: [card], board: [{ cardId: riches }] });
        const id = g.id(p, card, "trash");
        fund(g, p, card);
        expect(plays(g, p, id).some((a) => a.trashOption === 0)).toBe(true);
        const action = { type: "play" as const, card: id, trashOption: 0 };
        const json = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
        expect(json.ok).toBe(true);
        const hand = g.state.players[p].hand.length;
        g.act(p, action);
        if (json.ok) expect(json.state).toEqual(g.state);
        settle(g);
        expect(g.state.players[p].energy).toBe(0);
        if (card === consult) {
          expect(g.state.cards[id].zone).toBe("banished");
          expect(g.state.players[p].hand).toHaveLength(hand + 2);
        } else
          expect(g.state.cards[id]).toMatchObject({
            zone: "board",
            location: `${p}:base`,
            ready: card === gear,
          });
      });
    for (const flow of [false, 0] as const)
      it(`${p}'s ${flow === false ? "ordinary trash permission" : "Flow permission"} has the correct counter-to-hand result`, () => {
        const counter = "unl-131-219";
        const g = setup(
          p,
          { trash: [brittle], board: [{ cardId: riches }, { cardId: gear }] },
          { hand: [counter] },
        );
        const id = g.id(p, brittle, "trash"),
          target = g.id(p, gear, "board");
        const cost =
          flow === false
            ? getGameplayCard(brittle).cost
            : getGameplayCard(brittle).behavior!.flow![0];
        g.energy(p, cost.energy);
        g.power(p, runes[0], cost.power);
        expect(plays(g, p, id).some((a) => a.trashOption === (flow === false ? 1 : flow))).toBe(
          true,
        );
        g.act(p, {
          type: "play",
          card: id,
          trashOption: flow === false ? 1 : flow,
          targets: [[target]],
        });
        expect(g.state.players[p].energy).toBe(0);
        g.pass();
        play(g, other(p), counter, [[id]]);
        expect(g.state.cards[id].zone).toBe(flow === false ? "hand" : "banished");
        expect(g.state.cards[target].zone).toBe("board");
      });
    it(`${p}'s trash permission ends after Endless Riches is destroyed`, () => {
      const g = setup(p, { trash: [consult], board: [{ cardId: riches }] }, { hand: [brittle] });
      const id = g.id(p, consult, "trash"),
        source = g.id(p, riches, "board");
      g.act(p, { type: "endTurn" });
      settle(g);
      play(g, other(p), brittle, [[source]]);
      expect(g.state.cards[source].zone).toBe("banished");
      g.act(other(p), { type: "endTurn" });
      settle(g);
      fund(g, p, consult);
      expect(plays(g, p, id)).toEqual([]);
      expect(g.attempt(p, { type: "play", card: id }).ok).toBe(false);
    });
    it(`${p} cannot use trash permission to steal an enemy card or waive normal timing`, () => {
      const g = setup(
        p,
        { trash: [brittle], board: [{ cardId: riches }, { cardId: gear }] },
        { trash: [consult], hand: [consult] },
      );
      const enemy = g.id(other(p), consult, "trash"),
        own = g.id(p, brittle, "trash"),
        target = g.id(p, gear, "board");
      fund(g, p, consult);
      expect(g.attempt(p, { type: "play", card: enemy }).ok).toBe(false);
      g.act(p, { type: "endTurn" });
      settle(g);
      fund(g, other(p), consult);
      g.act(other(p), { type: "play", card: g.id(other(p), consult, "hand") });
      g.pass();
      fund(g, p, brittle);
      expect(
        g.attempt(p, { type: "play", card: own, trashOption: 1, targets: [[target]] }).ok,
      ).toBe(false);
    });
  }
});
describe("Endless Riches skips a phase, not every draw", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const empty of [false, true])
      it(`${p}'s ${empty ? "empty" : "nonempty"} deck is untouched by a skipped Draw Phase`, () => {
        hypothetical(gear, {
          effects: [],
          triggers: [{ event: "drawPhase", effects: [{ type: "draw", amount: 3 }] }],
        });
        const g = setup(p, {
          ...(empty ? { deck: [] } : {}),
          board: [{ cardId: riches }, { cardId: gear }],
        });
        const before = g.state,
          hand = before.players[p].hand.length;
        g.act(p, { type: "endTurn" });
        settle(g);
        g.act(other(p), { type: "endTurn" });
        settle(g);
        expect(g.state.phase).toBe("main");
        expect(g.state.turnPlayer).toBe(p);
        expect(g.state.players[p].deck).toEqual(before.players[p].deck);
        expect(g.state.players[p].hand).toHaveLength(hand);
        expect(g.state.players[other(p)].points).toBe(0);
        expect(
          g.state.events.filter(
            (e) =>
              e.type === "draw" &&
              e.player === p &&
              e.sequence >= (before.events.at(-1)?.sequence ?? 0) + 1,
          ),
        ).toEqual([]);
        expect(g.state.events.some((e) => e.type === "burnout" && e.player === p)).toBe(false);
      });
    it(`${p}'s ordinary Draw Phase trigger resolves before its one-card phase draw`, () => {
      hypothetical(gear, {
        effects: [],
        triggers: [{ event: "drawPhase", effects: [{ type: "draw", amount: 3 }] }],
      });
      const g = setup(p, { board: [{ cardId: gear }] });
      const hand = g.state.players[p].hand.length;
      g.act(p, { type: "endTurn" });
      settle(g);
      g.act(other(p), { type: "endTurn" });
      expect(g.state.players[p].hand).toHaveLength(hand);
      expect(g.state.chain.length).toBe(1);
      settle(g);
      expect(g.state.players[p].hand).toHaveLength(hand + 4);
    });
    it(`${p} still draws through spell instructions with Endless Riches active`, () => {
      const g = setup(p, { hand: [consult], board: [{ cardId: riches }] });
      const before = g.state.players[p].hand.length;
      play(g, p, consult);
      expect(g.state.players[p].hand).toHaveLength(before - 1 + 2);
      expect(g.state.cards[g.id(p, consult, "banished")].zone).toBe("banished");
    });
  }
});
describe("Trash banishment replaces completed discard and death events", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const kind of ["discard", "kill"] as const)
      it(`${p}'s replaced ${kind} cost stays paid without a false ${kind} trigger`, () => {
        hypothetical(gear, {
          effects: [],
          activated: [
            {
              cardCosts: [{ type: kind, amount: 1, kinds: ["unit"] }],
              effects: [{ type: "draw", amount: 1 }],
            },
          ],
        });
        hypothetical(unit, {
          effects: [],
          triggers: [
            {
              event: kind === "discard" ? "discard" : "death",
              effects: [{ type: "draw", amount: 5 }],
            },
          ],
        });
        const g = setup(p, {
          ...(kind === "discard" ? { hand: [unit] } : {}),
          board: [
            { cardId: riches },
            { cardId: gear },
            ...(kind === "kill" ? [{ cardId: unit }] : []),
          ],
        });
        const id = g.id(p, unit, kind === "discard" ? "hand" : "board"),
          source = g.id(p, gear, "board"),
          deck = g.state.players[p].deck.length;
        g.act(p, { type: "activate", card: source, ability: 0, costs: [[id]] });
        expect(g.state.cards[id].zone).toBe("banished");
        expect(g.state.players[p].deck).toHaveLength(deck);
        expect(g.state.players[p].discardedThisTurn ?? 0).toBe(0);
        expect(g.state.players[p].unitsDiedThisTurn ?? 0).toBe(0);
        expect(
          g.state.events.filter((e) => e.card === id && ["discarded", "killed"].includes(e.type)),
        ).toEqual([]);
        settle(g);
        expect(g.state.players[p].deck).toHaveLength(deck - 1);
      });
    for (const owner of [p, other(p)])
      it(`${p}'s trash replacement follows ownership when killing a unit owned by ${owner}`, () => {
        hypothetical(consult, {
          targets: [{ kind: "unit" }],
          effects: [{ type: "kill", to: { target: 0 } }],
        });
        const g = setup(
          p,
          { hand: [consult], board: [{ cardId: riches }] },
          { board: [{ cardId: unit, owner }] },
        );
        const id = g.id(other(p), unit, "board");
        play(g, p, consult, [[id]]);
        expect(g.state.cards[id]).toMatchObject({
          zone: owner === p ? "banished" : "trash",
          owner,
          controller: owner,
        });
        expect(g.state.players[other(p)].unitsDiedThisTurn ?? 0).toBe(owner === p ? 0 : 1);
      });
    it(`${p}'s replacement finishes simultaneous deaths even when Endless Riches is banished first`, () => {
      hypothetical(consult, {
        effects: [
          {
            type: "kill",
            to: { all: { oneOf: [{ kind: "unit" }, { kind: "gear" }], relation: "friendly" } },
          },
        ],
      });
      const g = setup(p, {
        hand: [consult],
        board: [{ cardId: riches }, { cardId: unit }, { cardId: unit }],
      });
      const source = g.id(p, riches, "board"),
        units = g.ids(p, unit, "board");
      play(g, p, consult);
      expect(g.state.prompt).toMatchObject({ type: "deathReplacement", player: p });
      const before = g.state;
      const first =
        before.prompt?.type === "deathReplacement"
          ? before.prompt.options.find((o) => o.unit === source)
          : undefined;
      expect(first).toBeDefined();
      const action = {
        type: "chooseDeathReplacement" as const,
        unit: source,
        replacement: first!.id,
      };
      const json = applyAction(JSON.parse(JSON.stringify(before)), p, action);
      expect(json.ok).toBe(true);
      g.act(p, action);
      if (json.ok) expect(json.state).toEqual(g.state);
      settle(g);
      for (let n = 0; n < 8 && g.state.prompt?.type === "deathReplacement"; n++) {
        const prompt = g.state.prompt;
        if (prompt?.type !== "deathReplacement") throw Error("Missing replacement");
        const option = prompt.options[0];
        g.act(p, { type: "chooseDeathReplacement", unit: option.unit, replacement: option.id });
        settle(g);
      }
      for (const id of [source, ...units]) expect(g.state.cards[id].zone).toBe("banished");
      expect(g.state.players[p].unitsDiedThisTurn ?? 0).toBe(0);
      expect(g.state.players[p].trash).toEqual([g.id(p, consult, "trash")]);
    });
  }
});

describe("Endless Riches competing replacements and hidden departure", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const first of ["banish", "sacrificeSelf"] as const)
      it(`${p} may order ${first} first when Hourglass competes with trash banishment`, () => {
        const faefolk = "unl-112-219";
        hypothetical(consult, {
          targets: [{ kind: "unit" }],
          effects: [{ type: "kill", to: { target: 0 } }],
        });
        const g = setup(
          p,
          {
            board: [
              { cardId: riches },
              { cardId: glass },
              { cardId: faefolk, location: "battlefield:0" },
            ],
          },
          { hand: [consult] },
        );
        const target = g.id(p, faefolk, "board"),
          hourglass = g.id(p, glass, "board");
        g.act(p, { type: "endTurn" });
        settle(g);
        play(g, other(p), consult, [[target]]);
        const prompt = g.state.prompt;
        if (prompt?.type !== "deathReplacement") throw Error("Missing competing replacements");
        expect(prompt.player).toBe(p);
        const option = prompt.options.find((o) => o.kind === first)!;
        const before = g.state;
        expect(
          g.attempt(other(p), {
            type: "chooseDeathReplacement",
            unit: target,
            replacement: option.id,
          }).ok,
        ).toBe(false);
        expect(g.state).toEqual(before);
        g.act(p, { type: "chooseDeathReplacement", unit: target, replacement: option.id });
        settle(g);
        if (first === "banish") {
          expect(g.state.cards[target].zone).toBe("banished");
          expect(g.state.cards[hourglass].zone).toBe("board");
        } else {
          expect(g.state.cards[target]).toMatchObject({
            zone: "board",
            location: `${p}:base`,
            ready: false,
            damage: 0,
          });
          expect(g.state.cards[hourglass].zone).toBe("banished");
        }
        expect(g.state.players[p].unitsDiedThisTurn ?? 0).toBe(0);
      });
    it(`${p}'s hidden card is revealed and banished when its battlefield is lost`, () => {
      const g = setup(
        p,
        {
          hand: [consult],
          board: [{ cardId: riches }, { cardId: unit, location: "battlefield:0" }],
        },
        { board: [{ cardId: unit }] },
      );
      const hidden = g.id(p, consult, "hand"),
        own = g.id(p, unit, "board"),
        enemy = g.id(other(p), unit, "board");
      g.power(p, runes[0]);
      g.act(p, { type: "hide", card: hidden, location: "battlefield:0" });
      g.act(p, { type: "move", cards: [own], destination: `${p}:base` });
      close(g);
      g.act(p, { type: "endTurn" });
      settle(g);
      g.act(other(p), { type: "move", cards: [enemy], destination: "battlefield:0" });
      close(g);
      expect(g.state.cards[hidden].zone).toBe("banished");
      expect(g.state.events.some((e) => e.type === "revealed" && e.card === hidden)).toBe(true);
      expect(projectGame(g.state, other(p)).cards.some((c) => c.id === hidden)).toBe(true);
      expect(g.state.events.some((e) => e.type === "killed" && e.card === hidden)).toBe(false);
    });
  }
});

describe("Endless Riches Burn Out and Flow cost composition", () => {
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s short deck repeatedly burns out and recycles actual burned cards`, () => {
      const g = setup(p, { hand: [riches], deck: [unit, gear] });
      const size = g.state.players[p].deck.length;
      play(g, p, riches);
      expect(g.state.players[p].burnedThisTurn).toBe(7);
      expect(g.state.players[other(p)].points).toBe(Math.floor(6 / size));
      const burned = g.state.events.filter((e) => e.type === "burned" && e.player === p);
      expect(burned).toHaveLength(7);
      for (const e of burned) expect(["deck", "trash"]).toContain(g.state.cards[e.card!].zone);
      expect(g.state.events.filter((e) => e.type === "burnout" && e.player === p)).toHaveLength(
        Math.floor(6 / size),
      );
    });
    it(`${p}'s empty deck and banished trash cause an immediate Burn Out loss`, () => {
      // The first copy also skips p2's initial Draw Phase, so the second copy's Burn causes the loss.
      const g = setup(p, {
        hand: [riches],
        deck: [],
        trash: [consult],
        board: [{ cardId: riches }],
      });
      play(g, p, riches);
      expect(g.state.winner).toBe(other(p));
      expect(g.state.players[other(p)].points).toBe(8);
      expect(g.state.players[p].trash).toEqual([]);
      expect(g.state.players[p].burnedThisTurn ?? 0).toBe(0);
    });
    it(`${p}'s Stargazer discounts a Flow spell's printed-cost trash play without installing Flow banishment`, () => {
      const g = setup(p, {
        trash: [brittle],
        board: [{ cardId: riches }, { cardId: "ven-098-166" }, { cardId: gear }],
      });
      const id = g.id(p, brittle, "trash"),
        target = g.id(p, gear, "board");
      g.energy(p, 1);
      g.power(p, runes[0]);
      g.act(p, { type: "play", card: id, trashOption: 1, targets: [[target]] });
      expect(g.state.cards[id].banishOnChainExit).toBeUndefined();
      expect(g.state.players[p].energy).toBe(0);
      settle(g);
      expect(g.state.cards[id].zone).toBe("banished");
      expect(g.state.cards[target].zone).toBe("banished");
    });
  }
});

for (const p of ["p1", "p2"] as const)
  for (const targetCard of ["token:mech", "ogn-007-298"])
    it(`${p}'s Endless Riches does not replace ${targetCard}'s death because it is not a main-deck card`, () => {
      const kind = targetCard === "token:mech" ? "unit" : "rune";
      hypothetical(consult, {
        targets: [{ kind }],
        effects: [{ type: "kill", to: { target: 0 } }],
      });
      const g = setup(p, {
        hand: [consult],
        board: [{ cardId: riches }, ...(kind === "unit" ? [{ cardId: targetCard }] : [])],
      });
      const id = g.id(p, targetCard, "board");
      play(g, p, consult, [[id]]);
      expect(g.state.cards[id].zone).toBe(kind === "unit" ? "removed" : "trash");
      expect(g.state.events.some((e) => e.type === "killed" && e.card === id)).toBe(true);
      expect(g.state.events.some((e) => e.type === "banished" && e.card === id)).toBe(false);
      expect(g.state.players[p].unitsDiedThisTurn ?? 0).toBe(kind === "unit" ? 1 : 0);
    });
