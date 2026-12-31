import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcEffect, AcTarget } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const cheap: AcClashCard = {
  id: "sent-cheap",
  name: "Cheap",
  cardType: "clash",
  colors: [],
  cost: { total: 2 },
  attack: 1,
  defense: 8,
};
const costly: AcClashCard = { ...cheap, id: "sent-costly", name: "Costly", cost: { total: 5 } };
const base: AcActionCard = {
  id: "sent-base",
  name: "Base",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const target = {
  type: "card",
  zones: ["clash", "accessory", "resource"],
  controller: "friendly",
  chosen: true,
} as const;
const lose: AcEffect = {
  type: "loseHealth",
  controller: "opponent",
  amount: { type: "movedResourceCostTotal" },
};
const send: AcActionCard = {
  ...base,
  id: "sent-send",
  effects: [{ type: "sendToOblivion", target }, lose],
};
const guard: AcActionCard = {
  ...base,
  id: "sent-guard",
  effects: [{ type: "preventSendingToOblivion", target, duration: "endOfTurn" }],
};
const factory: AcActionCard = {
  ...base,
  id: "sent-factory",
  effects: [
    {
      type: "createTokens",
      controller: "friendly",
      amount: 1,
      token: { name: "Costless", cardType: "clash", colors: [], attack: 1, defense: 8 },
    },
  ],
};
function fixture(action = send) {
  return Spec.fromFixture({
    definitions: [cheap, costly, action, guard, factory],
    playerOne: {
      clash: [cheap, costly],
      hand: [action, guard, factory],
      resource: [cheap],
      deck: [cheap, cheap],
    },
    playerTwo: {},
  });
}
function settle(g: Spec) {
  g.resolveOblivionOrder();
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  ) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveOblivionOrder();
  }
}
it.each([cheap, costly])("uses sent $name initial cost in the following effect", (def) => {
  const g = fixture();
  const initial = g.playerTwo.health();
  g.playerOne.play(send, g.playerOne.at(def, "clash"));
  settle(g);
  expect(g.playerOne.at(def, "oblivion")).toBeDefined();
  expect(g.playerTwo.health()).toBe(initial - def.cost.total);
});
it("sums a simultaneous send", () => {
  const all: AcActionCard = {
    ...send,
    id: "sent-all",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", zones: ["clash"], controller: "friendly" },
      },
      lose,
    ],
  };
  const g = fixture(all);
  const initial = g.playerTwo.health();
  g.playerOne.play(all);
  settle(g);
  expect(g.playerTwo.health()).toBe(initial - 7);
});
it("excludes a prohibited card from the sent cost total", () => {
  const all: AcActionCard = {
    ...send,
    id: "sent-exclude",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", zones: ["clash"], controller: "friendly" },
      },
      lose,
    ],
  };
  const g = fixture(all);
  g.playerOne.play(guard, g.playerOne.at(costly, "clash"));
  settle(g);
  const initial = g.playerTwo.health();
  g.playerOne.play(all);
  settle(g);
  expect(g.playerTwo.health()).toBe(initial - 2);
  expect(g.playerOne.at(costly, "clash")).toBeDefined();
});
it("a failed later send resets the earlier captured cost", () => {
  const first: AcTarget = { type: "declared", index: 0, selector: target };
  const second: AcTarget = { type: "declared", index: 1, selector: target };
  const twice: AcActionCard = {
    ...send,
    id: "sent-twice",
    effects: [
      { type: "sendToOblivion", target: first },
      lose,
      { type: "sendToOblivion", target: second },
      lose,
    ],
  };
  const g = fixture(twice);
  g.playerOne.play(guard, g.playerOne.at(cheap, "clash"));
  settle(g);
  const initial = g.playerTwo.health();
  g.playerOne.play(twice, g.playerOne.at(costly, "clash"), undefined, [
    g.playerOne.at(cheap, "clash"),
  ]);
  settle(g);
  expect(g.playerTwo.health()).toBe(initial - 5);
});
it("captures the cost of an in-play Resource Zone card", () => {
  const g = fixture();
  const initial = g.playerTwo.health();
  g.playerOne.play(send, g.playerOne.at(cheap, "resource"));
  settle(g);
  expect(g.playerTwo.health()).toBe(initial - 2);
});
it("a costless token contributes zero even after it ceases to exist", () => {
  const g = fixture();
  g.playerOne.play(factory);
  settle(g);
  const token = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "clash");
  if (!token) throw new Error("Missing token");
  const initial = g.playerTwo.health();
  g.playerOne.play(send, token);
  settle(g);
  expect(g.state.cards[token.instanceId]).toBeUndefined();
  expect(g.playerTwo.health()).toBe(initial);
});
it("saved Standby retains the source used for cost capture", () => {
  const g = fixture();
  const initial = g.playerTwo.health();
  g.playerOne.play(send, g.playerOne.at(costly, "clash"));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.health()).toBe(initial - 5);
});
