import { afterEach, describe, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { Action, PlayerFixture, PlayerId } from "./index.ts";
const kennen = "ven-113-166",
  dredge = "ven-049-166",
  brittle = "ven-003-166",
  consult = "ogn-083-298",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  stargazer = "ven-098-166";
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
  for (let n = 0; n < 10 && g.state.showdown && !g.state.showdown.combat && !g.state.prompt; n++) {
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
function conquer(g: RiftboundTestEngine, p: PlayerId, target: string, card = kennen) {
  g.act(p, { type: "move", cards: [g.id(p, card, "board")], destination: "battlefield:0" });
  close(g);
  expect(g.state.prompt).toMatchObject({ type: "targets", player: p });
  g.act(p, { type: "chooseTargets", targets: [[target]] });
  close(g);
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
// Official Core 829.1.b-c, 829.2; Vendetta patch: Flow is a permission and alternate base cost.
// Hypothetical authored text below isolates Core's non-resource/multiple-instance boundaries.
describe("Kennen grants Flow to a spell in trash", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const printing of [kennen, "ven-113a-166"])
      it(`${p}'s ${printing} burns the actual top two cards on play`, () => {
        const g = setup(p, { hand: [printing] });
        const top = g.state.players[p].deck.slice(0, 2);
        fund(g, p, printing);
        g.act(p, { type: "play", card: g.id(p, printing, "hand") });
        settle(g);
        expect(g.state.players[p].burnedThisTurn).toBe(2);
        expect(g.state.players[p].trash).toEqual(top);
        expect(g.state.events.filter((e) => e.type === "burned").map((e) => e.card)).toEqual(top);
      });
    it(`${p}'s conquer grants printed-cost Flow; a serialized replay resolves and banishes`, () => {
      const g = setup(p, { trash: [consult], board: [{ cardId: kennen }] });
      const id = g.id(p, consult, "trash");
      expect(keyword(g.state, g.state.cards[id], "flow")).toBe(0);
      conquer(g, p, id);
      expect(g.state.cards[id].grantedFlow).toEqual([getGameplayCard(consult).cost]);
      expect(keyword(g.state, g.state.cards[id], "flow")).toBe(1);
      expect(projectGame(g.state, other(p)).cards.find((c) => c.id === id)?.grantedFlow).toEqual([
        getGameplayCard(consult).cost,
      ]);
      fund(g, p, consult);
      const action = { type: "play" as const, card: id };
      expect(plays(g, p, id)).not.toHaveLength(0);
      const roundtrip = applyAction(JSON.parse(JSON.stringify(g.state)), p, action);
      expect(roundtrip.ok).toBe(true);
      const before = g.state.players[p].hand.length;
      g.act(p, action);
      if (roundtrip.ok) expect(roundtrip.state).toEqual(g.state);
      expect(g.state.cards[id].grantedFlow).toEqual([]);
      expect(g.state.cards[id].banishOnChainExit).toBe(p);
      settle(g);
      expect(g.state.players[p].hand).toHaveLength(before + 2);
      expect(g.state.cards[id]).toMatchObject({ zone: "banished", owner: p });
      expect(g.attempt(p, action).ok).toBe(false);
    });
    it(`${p}'s unspent Flow grant expires in trash at turn end`, () => {
      const g = setup(p, { trash: [consult], board: [{ cardId: kennen }] });
      const id = g.id(p, consult, "trash");
      conquer(g, p, id);
      g.act(p, { type: "endTurn" });
      settle(g);
      expect(g.state.cards[id].zone).toBe("trash");
      expect(keyword(g.state, g.state.cards[id], "flow")).toBe(0);
      g.act(other(p), { type: "endTurn" });
      settle(g);
      fund(g, p, consult);
      expect(plays(g, p, id)).toEqual([]);
      expect(g.attempt(p, { type: "play", card: id }).ok).toBe(false);
    });
    for (const flow of [0, 1])
      it(`${p} chooses ${flow === 0 ? "printed" : "Kennen-granted"} Flow without paying the other cost`, () => {
        const g = setup(p, { trash: [brittle], board: [{ cardId: kennen }, { cardId: gear }] });
        const id = g.id(p, brittle, "trash"),
          victim = g.id(p, gear, "board");
        conquer(g, p, id);
        expect(keyword(g.state, g.state.cards[id], "flow")).toBe(2);
        const cost =
          flow === 0 ? getGameplayCard(brittle).behavior!.flow![0] : getGameplayCard(brittle).cost;
        g.energy(p, cost.energy);
        g.power(p, runes[0], cost.power);
        expect(plays(g, p, id).some((a) => a.trashOption === flow)).toBe(true);
        g.act(p, { type: "play", card: id, trashOption: flow, targets: [[victim]] });
        expect(g.state.players[p].energy).toBe(0);
        settle(g);
        expect(g.state.cards[victim].zone).toBe("trash");
        expect(g.state.cards[id].zone).toBe("banished");
      });
    it(`${p}'s grant cannot target an enemy spell or a non-spell`, () => {
      const g = setup(
        p,
        { trash: [consult, unit], board: [{ cardId: kennen }] },
        { trash: [consult] },
      );
      g.act(p, { type: "move", cards: [g.id(p, kennen, "board")], destination: "battlefield:0" });
      close(g);
      for (const id of [g.id(other(p), consult, "trash"), g.id(p, unit, "trash")]) {
        const before = g.state;
        expect(g.attempt(p, { type: "chooseTargets", targets: [[id]] }).ok).toBe(false);
        expect(g.state).toEqual(before);
      }
      g.act(p, { type: "chooseTargets", targets: [[g.id(p, consult, "trash")]] });
      close(g);
    });
  }
});
describe("Flow cost finalization and payment", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const flow of [0, 1])
      it(`${p} pays only non-resource costs from selected Flow instance ${flow}`, () => {
        hypothetical(dredge, {
          flow: [
            { energy: 1, power: 0, domains: [], cardCosts: [{ type: "discard", amount: 1 }] },
            {
              energy: 0,
              power: 1,
              domains: ["fury"],
              cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }],
            },
          ],
          effects: [{ type: "draw", amount: 1 }],
        });
        const g = setup(p, { trash: [dredge], hand: [consult], board: [{ cardId: unit }] });
        const id = g.id(p, dredge, "trash"),
          discard = g.id(p, consult, "hand"),
          sacrifice = g.id(p, unit, "board");
        if (flow === 0) g.energy(p, 1);
        else g.power(p, runes[0]);
        const paid = flow === 0 ? discard : sacrifice;
        const before = g.state;
        expect(
          g.attempt(p, {
            type: "play",
            card: id,
            trashOption: flow,
            costs: [[flow === 0 ? sacrifice : discard]],
          }).ok,
        ).toBe(false);
        expect(g.state).toEqual(before);
        const actions = plays(g, p, id);
        expect(actions.some((a) => a.trashOption === flow && a.costs?.[0]?.[0] === paid)).toBe(
          true,
        );
        expect(actions.some((a) => a.trashOption === 1 - flow)).toBe(false);
        g.act(p, { type: "play", card: id, trashOption: flow, costs: [[paid]] });
        expect(g.state.cards[paid].zone).toBe("trash");
        expect(g.state.cards[flow === 0 ? sacrifice : discard].zone).toBe(
          flow === 0 ? "board" : "hand",
        );
        expect(g.state.players[p].energy).toBe(0);
        expect(g.state.players[p].power.fury ?? 0).toBe(0);
        settle(g);
        expect(g.state.cards[id].zone).toBe("banished");
      });
    it(`${p}'s mandatory additional and Repeat costs remain alongside Flow's base payment`, () => {
      hypothetical(dredge, {
        cardCosts: [{ type: "exhaust", amount: 1, kinds: ["unit"] }],
        flow: [{ energy: 1, power: 0, domains: [], cardCosts: [{ type: "discard", amount: 1 }] }],
        repeat: [
          {
            cost: { energy: 1, power: 0, domains: [] },
            cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }],
          },
        ],
        effects: [{ type: "draw", amount: 1 }],
      });
      const g = setup(p, {
        trash: [dredge],
        hand: [consult],
        board: [{ cardId: unit }, { cardId: unit }],
      });
      const id = g.id(p, dredge, "trash"),
        discard = g.id(p, consult, "hand"),
        [exhaust, sacrifice] = g.ids(p, unit, "board");
      g.energy(p, 2);
      const before = g.state;
      const action = {
        type: "play" as const,
        card: id,
        repeat: [0],
        costs: [[exhaust], [discard], [sacrifice]],
        costOrder: [2, 1, 0],
      };
      expect(g.attempt(p, { ...action, costs: [[exhaust], [discard]] }).ok).toBe(false);
      expect(g.state).toEqual(before);
      const hand = g.state.players[p].hand.length;
      g.act(p, action);
      expect(g.state.cards[exhaust].ready).toBe(false);
      expect(g.state.cards[sacrifice].zone).toBe("trash");
      expect(g.state.cards[discard].zone).toBe("trash");
      expect(g.state.players[p].energy).toBe(0);
      const paidEvents = g.state.events.filter(
        (e) =>
          ["killed", "discarded", "exhausted"].includes(e.type) &&
          [exhaust, discard, sacrifice].includes(e.card ?? ""),
      );
      expect(paidEvents.map((e) => e.card)).toEqual([sacrifice, discard, exhaust]);
      settle(g);
      expect(g.state.players[p].hand).toHaveLength(hand - 1 + 2);
      expect(g.state.cards[id].zone).toBe("banished");
    });
    it(`${p} cannot finalize an unaffordable Flow payment or select a missing instance`, () => {
      hypothetical(dredge, {
        flow: [
          {
            energy: 0,
            power: 0,
            domains: [],
            cardCosts: [{ type: "discard", amount: 1, kinds: ["gear"] }],
          },
        ],
        effects: [{ type: "draw", amount: 1 }],
      });
      const g = setup(p, { trash: [dredge] });
      const id = g.id(p, dredge, "trash");
      expect(plays(g, p, id)).toEqual([]);
      const before = g.state;
      for (const flow of [undefined, -1, 1, 0.5, NaN]) {
        expect(g.attempt(p, { type: "play", card: id, trashOption: flow }).ok).toBe(false);
        expect(g.state).toEqual(before);
      }
    });
    it(`${p}'s omitted index selects the first Flow and does not waive its non-resource cost`, () => {
      hypothetical(dredge, {
        flow: [{ energy: 0, power: 0, domains: [], cardCosts: [{ type: "discard", amount: 1 }] }],
        effects: [{ type: "draw", amount: 1 }],
      });
      const g = setup(p, { trash: [dredge], hand: [consult] });
      const id = g.id(p, dredge, "trash"),
        payment = g.id(p, consult, "hand");
      expect(g.attempt(p, { type: "play", card: id }).ok).toBe(false);
      g.act(p, { type: "play", card: id, costs: [[payment]] });
      settle(g);
      expect(g.state.cards[payment].zone).toBe("trash");
      expect(g.state.cards[id].zone).toBe("banished");
    });
    it(`${p}'s hand cast uses printed base and no Flow-specific non-resource payment`, () => {
      hypothetical(dredge, {
        flow: [
          {
            energy: 0,
            power: 0,
            domains: [],
            cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }],
          },
        ],
        effects: [{ type: "draw", amount: 1 }],
      });
      const g = setup(p, { hand: [dredge], board: [{ cardId: unit }] });
      const id = g.id(p, dredge, "hand"),
        ally = g.id(p, unit, "board");
      fund(g, p, dredge);
      expect(g.attempt(p, { type: "play", card: id, trashOption: 0 }).ok).toBe(false);
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.cards[ally].zone).toBe("board");
      expect(g.state.cards[id].zone).toBe("trash");
    });
    it(`${p}'s non-resource cost stays paid when the Flow spell is countered`, () => {
      hypothetical(dredge, {
        flow: [{ energy: 0, power: 0, domains: [], cardCosts: [{ type: "discard", amount: 1 }] }],
        effects: [{ type: "draw", amount: 1 }],
      });
      const counter = "unl-131-219",
        g = setup(p, { trash: [dredge], hand: [consult] }, { hand: [counter] });
      const id = g.id(p, dredge, "trash"),
        payment = g.id(p, consult, "hand");
      const beforeHand = g.state.players[p].hand.length;
      g.act(p, { type: "play", card: id, costs: [[payment]] });
      g.pass();
      fund(g, other(p), counter);
      g.act(other(p), { type: "play", card: g.id(other(p), counter, "hand"), targets: [[id]] });
      settle(g);
      expect(g.state.cards[id].zone).toBe("banished");
      expect(g.state.cards[payment].zone).toBe("trash");
      expect(g.state.players[p].hand).toHaveLength(beforeHand - 1);
    });
    it(`${p}'s own execution may return a Flow spell without its delayed banishment`, () => {
      hypothetical(dredge, {
        flow: [{ energy: 0, power: 0, domains: [] }],
        effects: [{ type: "return", to: "spell" }],
      });
      const g = setup(p, { trash: [dredge] });
      const id = g.id(p, dredge, "trash");
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.cards[id].zone).toBe("hand");
      expect(g.state.cards[id].banishOnChainExit).toBeUndefined();
    });
  }
});
describe("Stargazer discounts Flow spells played from trash", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const copies of [1, 2])
      for (const card of [dredge, brittle])
        it(`${p}'s ${copies} Stargazer copies reduce ${card} Energy to a floor of one`, () => {
          const g = setup(p, {
            trash: [card],
            board: [
              ...Array.from({ length: copies }, () => ({ cardId: stargazer })),
              { cardId: gear },
            ],
          });
          const id = g.id(p, card, "trash"),
            victim = g.id(p, gear, "board");
          const flow = getGameplayCard(card).behavior!.flow![0];
          const energy = Math.max(1, flow.energy - 2 * copies);
          g.energy(p, energy);
          if (flow.power) g.power(p, runes[0], flow.power);
          g.act(p, { type: "play", card: id, targets: card === brittle ? [[victim]] : [] });
          expect(g.state.players[p].energy).toBe(0);
          settle(g);
          expect(g.state.cards[id].zone).toBe("banished");
        });
    it(`${p}'s Stargazer does not reduce a Flow spell played from hand`, () => {
      const g = setup(p, { hand: [dredge], board: [{ cardId: stargazer }] });
      const id = g.id(p, dredge, "hand");
      g.energy(p, 1);
      expect(g.attempt(p, { type: "play", card: id }).ok).toBe(false);
      g.energy(p, 1);
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.cards[id].zone).toBe("trash");
    });
    it(`${p}'s Stargazer applies to Kennen-granted Flow`, () => {
      const g = setup(p, { trash: [consult], board: [{ cardId: stargazer }, { cardId: kennen }] });
      const id = g.id(p, consult, "trash");
      conquer(g, p, id);
      g.energy(p, 2);
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.cards[id].zone).toBe("banished");
    });
  }
});

describe("Flow grant lifetime and independent instances", () => {
  for (const p of ["p1", "p2"] as const) {
    it(`${p}'s Flow grant is lost when the spell leaves trash and does not return with it`, () => {
      // Core zone-change fixture: return a chosen friendly spell from trash to hand.
      hypothetical(brittle, {
        targets: [{ kind: "spell", zone: "trash", relation: "friendly" }],
        effects: [{ type: "return", to: { target: 0 } }],
      });
      const g = setup(p, { trash: [consult], hand: [brittle], board: [{ cardId: kennen }] });
      const id = g.id(p, consult, "trash");
      conquer(g, p, id);
      expect(keyword(g.state, g.state.cards[id], "flow")).toBe(1);
      fund(g, p, brittle);
      g.act(p, { type: "play", card: g.id(p, brittle, "hand"), targets: [[id]] });
      settle(g);
      expect(g.state.cards[id].zone).toBe("hand");
      expect(keyword(g.state, g.state.cards[id], "flow")).toBe(0);
      fund(g, p, consult);
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.cards[id].zone).toBe("trash");
      expect(keyword(g.state, g.state.cards[id], "flow")).toBe(0);
      fund(g, p, consult);
      expect(plays(g, p, id)).toEqual([]);
      expect(g.attempt(p, { type: "play", card: id }).ok).toBe(false);
    });
    for (const flow of [0, 1, 2])
      it(`${p} can select Flow ${flow} among printed and two separately granted costs`, () => {
        hypothetical(consult, {
          timing: "reaction",
          targets: [{ kind: "spell", zone: "trash", relation: "friendly" }],
          effects: [
            {
              type: "grantFlow",
              to: { target: 0 },
              cost: { energy: 1, power: 1, domains: ["mind"] },
            },
            {
              type: "grantFlow",
              to: { target: 0 },
              cost: {
                energy: 0,
                power: 0,
                domains: [],
                cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }],
              },
            },
          ],
        });
        const g = setup(p, {
          trash: [brittle],
          hand: [consult],
          board: [{ cardId: unit }, { cardId: gear }],
        });
        const id = g.id(p, brittle, "trash"),
          sacrifice = g.id(p, unit, "board"),
          victim = g.id(p, gear, "board");
        fund(g, p, consult);
        g.act(p, { type: "play", card: g.id(p, consult, "hand"), targets: [[id]] });
        settle(g);
        expect(keyword(g.state, g.state.cards[id], "flow")).toBe(3);
        const all = [
          getGameplayCard(brittle).behavior!.flow![0],
          ...g.state.cards[id].grantedFlow!,
        ];
        const cost = all[flow];
        g.energy(p, cost.energy);
        if (cost.power) g.power(p, flow === 0 ? runes[0] : runes[2], cost.power);
        const choices = flow === 2 ? [[sacrifice]] : [];
        expect(plays(g, p, id).some((a) => a.trashOption === flow)).toBe(true);
        const json = applyAction(JSON.parse(JSON.stringify(g.state)), p, {
          type: "play",
          card: id,
          trashOption: flow,
          targets: [[victim]],
          costs: choices,
        });
        expect(json.ok).toBe(true);
        g.act(p, {
          type: "play",
          card: id,
          trashOption: flow,
          targets: [[victim]],
          costs: choices,
        });
        if (json.ok) expect(json.state).toEqual(g.state);
        expect(g.state.players[p].energy).toBe(0);
        expect(g.state.cards[sacrifice].zone).toBe(flow === 2 ? "trash" : "board");
        settle(g);
        expect(g.state.cards[victim].zone).toBe("trash");
        expect(g.state.cards[id].zone).toBe("banished");
      });
    it(`${p}'s opponent's Stargazer does not discount a Flow payment`, () => {
      const g = setup(p, { trash: [dredge] }, { board: [{ cardId: stargazer }] });
      const id = g.id(p, dredge, "trash");
      g.energy(p, 1);
      expect(g.attempt(p, { type: "play", card: id }).ok).toBe(false);
      g.energy(p, 1);
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.cards[id].zone).toBe("banished");
    });
    it(`${p}'s Stargazer never increases a zero-Energy Flow cost to its floor`, () => {
      hypothetical(dredge, {
        flow: [{ energy: 0, power: 0, domains: [] }],
        effects: [{ type: "draw", amount: 1 }],
      });
      const g = setup(p, { trash: [dredge], board: [{ cardId: stargazer }] });
      const id = g.id(p, dredge, "trash");
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.cards[id].zone).toBe("banished");
    });
  }
});

describe("Flow characteristics during effect-instructed plays", () => {
  for (const p of ["p1", "p2"] as const) {
    for (const characteristic of ["printed", "granted", "absent"] as const)
      it(`${p}'s Stargazer checks ${characteristic} Flow in the saved trash origin of a pending play`, () => {
        hypothetical(gear, {
          effects: [],
          activated: [
            {
              targets: [{ kind: "spell", zone: "trash", relation: "friendly" }],
              effects: [
                { type: "playCard", to: { target: 0 }, cost: { energy: 4, power: 0, domains: [] } },
              ],
            },
          ],
        });
        const card = characteristic === "printed" ? dredge : consult;
        const g = setup(p, {
          trash: [card],
          board: [
            { cardId: gear },
            { cardId: stargazer },
            ...(characteristic === "granted" ? [{ cardId: kennen }] : []),
          ],
        });
        const id = g.id(p, card, "trash");
        if (characteristic === "granted") conquer(g, p, id);
        g.act(p, { type: "activate", card: g.id(p, gear, "board"), ability: 0, targets: [[id]] });
        settle(g);
        expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: p });
        expect(g.state.cards[id].zone).toBe("chain");
        const payment = characteristic === "absent" ? 4 : 2;
        g.energy(p, payment);
        // An instructed play retains its own base cost; it is not automatically a Flow play.
        expect(g.attempt(p, { type: "play", card: id, trashOption: 0 }).ok).toBe(false);
        g.act(p, { type: "play", card: id });
        settle(g);
        expect(g.state.players[p].energy).toBe(0);
        expect(g.state.cards[id].zone).toBe("trash");
        expect(g.state.cards[id].grantedFlow).toEqual([]);
      });
    it(`${p} may reduce below Stargazer's floor with a later total-cost discount`, () => {
      hypothetical(gear, {
        effects: [],
        activated: [
          {
            effects: [{ type: "nextSpell", energyDiscount: 1 }],
          },
        ],
      });
      const g = setup(p, { trash: [dredge], board: [{ cardId: gear }, { cardId: stargazer }] });
      g.act(p, { type: "activate", card: g.id(p, gear, "board"), ability: 0 });
      settle(g);
      const id = g.id(p, dredge, "trash");
      g.act(p, { type: "play", card: id });
      settle(g);
      expect(g.state.players[p].energy).toBe(0);
      expect(g.state.cards[id].zone).toBe("banished");
    });
  }
});

for (const p of ["p1", "p2"] as const)
  it(`${p}'s Stargazer cannot discount a Flow spell instructed from the opponent's trash`, () => {
    hypothetical(gear, {
      effects: [],
      activated: [
        {
          targets: [{ kind: "spell", zone: "trash", relation: "enemy" }],
          effects: [
            { type: "playCard", to: { target: 0 }, cost: { energy: 4, power: 0, domains: [] } },
          ],
        },
      ],
    });
    const g = setup(p, { board: [{ cardId: gear }, { cardId: stargazer }] }, { trash: [dredge] });
    const id = g.id(other(p), dredge, "trash");
    g.act(p, { type: "activate", card: g.id(p, gear, "board"), ability: 0, targets: [[id]] });
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "finalizePlay", player: p });
    g.energy(p, 2);
    expect(g.attempt(p, { type: "play", card: id }).ok).toBe(false);
    g.energy(p, 2);
    g.act(p, { type: "play", card: id });
    settle(g);
    expect(g.state.players[p].energy).toBe(0);
    expect(g.state.cards[id]).toMatchObject({
      zone: "trash",
      owner: other(p),
      controller: other(p),
    });
  });
