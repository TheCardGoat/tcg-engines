import { describe, expect, it } from "vitest";
import type { Ability, Effect, Trigger } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { Action, GameState, PlayerId } from "./index.ts";
const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  rune = "ogn-126-298",
  gold = "sfd-t03";
function fixture(ability: Ability) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [unit, "ogn-029-298"],
        trash: [big, big],
        board: [
          { cardId: unit },
          { cardId: unit },
          { cardId: small },
          { cardId: big },
          ...Array.from({ length: 20 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.playerOne.energy(4);
  let state = game.state;
  const host = game.ids("p1", unit, "board")[0];
  const trigger: Trigger = {
    event: "play",
    scope: "friendly",
    repeat: [{ cost: { energy: 0, power: 0, domains: [] } }],
    ...ability,
  };
  state.cards[host].grantedTriggers = [trigger];
  const act = (action: Action, player: PlayerId = state.prompt?.player ?? state.priority) => {
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  };
  const settle = () => {
    for (let i = 0; i < 100; i++) {
      if (state.prompt?.type === "orderTriggers")
        act({ type: "orderTriggers", ids: state.prompt.ids });
      else if (state.prompt || !state.chain.length) return;
      else act({ type: "pass" });
    }
    throw new Error("Unsettled fixture");
  };
  const fund = (amount: number) => {
    for (let i = 0; i < amount; i++) {
      const card = Object.values(state.cards).find(
        (c) => c.cardId === rune && c.zone === "board" && c.ready,
      )!;
      act({ type: "rune", card: card.id, mode: "energy" });
    }
  };
  const power = (amount: number) => {
    for (let i = 0; i < amount; i++) {
      const card = Object.values(state.cards).find((c) => c.cardId === rune && c.zone === "board")!;
      act({ type: "rune", card: card.id, mode: "power" });
    }
  };
  act({ type: "play", card: game.id("p1", unit, "hand") });
  settle();
  return {
    host,
    get state() {
      return state;
    },
    act,
    settle,
    fund,
    power,
    restore: (saved: GameState) => {
      state = saved;
    },
  };
}
it("Repeat computes each showdown Energy amount from its own chosen unit", () => {
  const game = fixture({
    targets: [{ kind: "unit" }],
    effects: [{ type: "add", showdownEnergy: { might: { target: 0 } } }],
  });
  const first = Object.values(game.state.cards).find(
    (card) => card.cardId === small && card.zone === "board",
  )!.id;
  const second = Object.values(game.state.cards).find(
    (card) => card.cardId === big && card.zone === "board",
  )!.id;
  game.act({ type: "chooseTargets", repeat: [0], targets: [[first], [second]] });
  game.settle();
  expect(game.state.players.p1.showdownEnergy).toBe(10);
  expect(game.state.chain).toHaveLength(0);
});

const wrappers: { name: string; wrap: (move: Effect) => Effect }[] = [
  {
    name: "conditional",
    wrap: (move) => ({
      type: "if",
      condition: { controlledCount: { kind: "unit", minimum: 1 } },
      effects: [move],
    }),
  },
  {
    name: "otherwise",
    wrap: (move) => ({
      type: "if",
      condition: { controlledCount: { kind: "unit", minimum: 99 } },
      effects: [],
      otherwise: [move],
    }),
  },
  {
    name: "choice",
    wrap: (move) => ({ type: "choose", options: [{ label: "Move", effects: [move] }] }),
  },
  {
    name: "payment",
    wrap: (move) => ({
      type: "payCost",
      cost: { energy: 0, power: 0, domains: [] },
      effects: [move],
    }),
  },
];
for (const { name, wrap } of wrappers)
  describe(`Repeat ${name} movement`, () => {
    it("binds independent destinations for both executions", () => {
      const game = fixture({
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [wrap({ type: "move", to: { target: 0 }, choice: 0 })],
      });
      const targets = Object.values(game.state.cards)
        .filter((c) => c.cardId === unit && c.zone === "board" && c.id !== game.host)
        .slice(0, 2)
        .map((c) => c.id);
      const action: Action = {
        type: "chooseTargets",
        repeat: [0],
        targets: targets.map((id) => [id]),
        destinations: ["battlefield:0", "battlefield:1"],
      };
      expect(applyAction(game.state, "p1", { ...action, destinations: ["battlefield:0"] }).ok).toBe(
        false,
      );
      game.act(action);
      game.settle();
      for (let i = 0; i < 2; i++) {
        if (game.state.prompt?.type === "choice") game.act({ type: "chooseOption", option: 0 });
        else if (game.state.prompt?.type === "effectPayment")
          game.act({ type: "payEffect", pay: true });
        game.settle();
      }
      expect(game.state.cards[targets[0]].location).toBe("battlefield:0");
      expect(game.state.cards[targets[1]].location).toBe("battlefield:1");
    });
  });
it("suggests legal destinations for a nested movement instruction", () => {
  const game = fixture({
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [wrappers[0].wrap({ type: "move", to: { target: 0 }, choice: 0 })],
  });
  let found = false;
  for (const action of suggestedActions(game.state, "p1"))
    if (
      action.type === "chooseTargets" &&
      action.repeat?.length === 1 &&
      action.destinations?.length === 2
    ) {
      found = true;
      break;
    }
  expect(found).toBe(true);
});
it("nested movement without targets still prompts before resolution", () => {
  const game = fixture({ effects: [wrappers[0].wrap({ type: "move", to: "self", choice: 0 })] });
  expect(game.state.prompt?.type).toBe("targets");
  game.act({ type: "chooseTargets", targets: [], destinations: ["battlefield:0"] });
  game.settle();
  expect(game.state.cards[game.host].location).toBe("battlefield:0");
});
it("keeps destinations in new reflexive abilities out of the parent's choices", () => {
  const game = fixture({
    effects: [
      {
        type: "reflexive",
        ability: {
          targets: [{ kind: "unit", relation: "friendly" }],
          effects: [{ type: "move", to: { target: 0 }, choice: 0 }],
        },
      },
    ],
  });
  game.act({ type: "chooseTargets", targets: [], repeat: [0] });
  game.settle();
  const ids = Object.values(game.state.cards)
    .filter((c) => c.cardId === unit && c.zone === "board" && c.id !== game.host)
    .slice(0, 2)
    .map((c) => c.id);
  game.act({ type: "chooseTargets", targets: [[ids[0]]], destinations: ["battlefield:0"] });
  game.settle();
  game.act({ type: "chooseTargets", targets: [[ids[1]]], destinations: ["battlefield:1"] });
  game.settle();
  expect(game.state.cards[ids[0]].location).toBe("battlefield:0");
  expect(game.state.cards[ids[1]].location).toBe("battlefield:1");
});
it("uses the payment saved by each execution when adding Energy", () => {
  const game = fixture({
    effects: [
      { type: "payPower", key: "conversion" },
      { type: "add", energy: { paid: "conversion" } },
    ],
  });
  game.power(3);
  game.act({ type: "chooseTargets", targets: [], repeat: [0] });
  game.settle();
  game.act({ type: "payPower", amount: 1 });
  game.settle();
  expect(game.state.players.p1.energy).toBe(1);
  game.act({ type: "payPower", amount: 2 });
  game.settle();
  expect(game.state.players.p1.energy).toBe(3);
});
it("uses the payment saved by each execution when adding Power", () => {
  const game = fixture({
    effects: [
      { type: "payEnergy", key: "conversion" },
      { type: "add", power: "universal", amount: { paid: "conversion" } },
    ],
  });
  game.fund(3);
  game.act({ type: "chooseTargets", targets: [], repeat: [0] });
  game.settle();
  game.act({ type: "payEnergy", amount: 1 });
  game.settle();
  expect(game.state.players.p1.power.universal).toBe(1);
  game.act({ type: "payEnergy", amount: 2 });
  game.settle();
  expect(game.state.players.p1.power.universal).toBe(3);
});
it("counts the selection for the current execution without reusing the earlier selection", () => {
  const game = fixture({
    effects: [
      { type: "selectCards", key: "chosen", from: { hand: "self" }, min: 0, max: 1 },
      {
        type: "token",
        cardId: gold,
        amount: { selectedCount: { key: "chosen", maximum: 1 } },
        location: "base",
      },
    ],
  });
  game.act({ type: "chooseTargets", targets: [], repeat: [0] });
  game.settle();
  game.act({ type: "chooseCards", cards: [game.state.players.p1.hand[0]] });
  game.settle();
  game.act({ type: "chooseCards", cards: [] });
  game.settle();
  expect(
    Object.values(game.state.cards).filter((c) => c.cardId === gold && c.zone === "board"),
  ).toHaveLength(1);
});
it("repeated Might grants read each execution's donor", () => {
  const game = fixture({
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "friendly" },
    ],
    effects: [{ type: "grantMightAndKeywords", from: { target: 0 }, to: { target: 1 } }],
  });
  const donor1 = Object.values(game.state.cards).find(
      (c) => c.cardId === small && c.zone === "board",
    )!,
    donor2 = Object.values(game.state.cards).find((c) => c.cardId === big && c.zone === "board")!;
  const recipients = Object.values(game.state.cards)
    .filter((c) => c.cardId === unit && c.zone === "board" && c.id !== game.host)
    .slice(0, 2);
  game.act({
    type: "chooseTargets",
    repeat: [0],
    targets: [[donor1.id], [recipients[0].id], [donor2.id], [recipients[1].id]],
  });
  game.settle();
  expect(might(game.state, game.state.cards[recipients[0].id])).toBe(6);
  expect(might(game.state, game.state.cards[recipients[1].id])).toBe(12);
});
it("keeps dynamic play discounts separate across executions and JSON continuation", () => {
  const game = fixture({
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", zone: "trash", relation: "friendly" },
    ],
    effects: [
      { type: "remember", key: "discount", from: { target: 0 } },
      {
        type: "playCard",
        to: { target: 1 },
        energyDiscount: { remembered: "discount", stat: "might" },
      },
    ],
  });
  game.fund(8);
  const donor = Object.values(game.state.cards).find(
      (c) => c.cardId === small && c.zone === "board",
    )!,
    cards = game.state.players.p1.trash;
  game.act({
    type: "chooseTargets",
    repeat: [0],
    targets: [[game.host], [cards[0]], [donor.id], [cards[1]]],
  });
  game.settle();
  expect(game.state.prompt?.type).toBe("finalizePlay");
  game.restore(JSON.parse(JSON.stringify(game.state)));
  game.act({ type: "play", card: cards[0] });
  game.settle();
  expect(game.state.players.p1.energy).toBe(5);
  game.act({ type: "play", card: cards[1] });
  game.settle();
  expect(game.state.players.p1.energy).toBe(0);
  expect(cards.every((id) => game.state.cards[id].zone === "board")).toBe(true);
});

it("binds destinations nested in each execution's successful-kill branch", () => {
  const game = fixture({
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "friendly" },
    ],
    effects: [
      {
        type: "kill",
        to: { target: 0 },
        ifKilled: [{ type: "move", to: { target: 1 }, choice: 0 }],
      },
    ],
  });
  const victims = [
    game.host,
    Object.values(game.state.cards).find((c) => c.cardId === big && c.zone === "board")!.id,
  ];
  const moving = Object.values(game.state.cards)
    .filter((c) => c.cardId === unit && c.zone === "board" && c.id !== game.host)
    .slice(0, 2)
    .map((c) => c.id);
  game.act({
    type: "chooseTargets",
    repeat: [0],
    targets: [[victims[0]], [moving[0]], [victims[1]], [moving[1]]],
    destinations: ["battlefield:0", "battlefield:1"],
  });
  game.settle();
  expect(victims.every((id) => game.state.cards[id].zone === "trash")).toBe(true);
  expect(game.state.cards[moving[0]].location).toBe("battlefield:0");
  expect(game.state.cards[moving[1]].location).toBe("battlefield:1");
});
