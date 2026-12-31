import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "order-choice-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "order-choice-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const heal: AcClashCard = {
  ...body,
  id: "order-choice-heal",
  name: "Heal",
  abilities: [
    {
      kind: "triggered",
      text: "Gain three health",
      trigger: { event: "dealtNonClashDamage" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
  ],
};
const lose: AcClashCard = {
  ...body,
  id: "order-choice-lose",
  name: "Lose",
  abilities: [
    {
      kind: "triggered",
      text: "Lose two health",
      trigger: { event: "dealtNonClashDamage" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 2 }],
    },
  ],
};
const action: AcActionCard = {
  id: "order-choice-action",
  name: "Damage all",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
function fixture(both = false) {
  return Spec.fromFixture({
    definitions: [hero, heal, lose, action],
    playerOne: { contender: hero, health: 39, clash: [heal, lose], hand: [action] },
    playerTwo: { contender: hero, health: 39, clash: both ? [heal, lose] : [] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function order(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal" || !c.triggerOrder) throw new Error("Expected trigger order");
  const option = c.options.find((o) => o.label.startsWith(label));
  if (!option) throw new Error("Missing trigger");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
}
it.each([
  ["Heal", 38],
  ["Lose", 40],
] as const)("choosing %s first changes the printed result to %s", (first, expected) => {
  const g = fixture();
  g.playerOne.play(action);
  settle(g);
  expect(g.playerOne.health()).toBe(39);
  order(g, first);
  expect(g.playerOne.health()).toBe(expected);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("both controllers choose APNAP before any trigger resolves", () => {
  const g = fixture(true);
  g.playerOne.play(action);
  settle(g);
  expect(g.state.pendingChoices[0].playerId).toBe("player-one");
  order(g, "Heal");
  expect(g.playerOne.health()).toBe(39);
  expect(g.playerTwo.health()).toBe(39);
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  order(g, "Lose");
  expect(g.playerOne.health()).toBe(38);
  expect(g.playerTwo.health()).toBe(40);
  const losses = g.state.moveLog.filter(
    (e) => e.type === "effect.health" && e.message.includes("loses"),
  );
  expect(losses.map((e) => e.playerId)).toEqual(["player-two", "player-one"]);
});
it("saved placement preserves the first controller's chosen order", () => {
  const g = fixture(true);
  g.playerOne.play(action);
  settle(g);
  order(g, "Heal");
  const saved = Spec.fromState(structuredClone(g.state));
  order(saved, "Lose");
  expect(saved.playerOne.health()).toBe(38);
  expect(saved.playerTwo.health()).toBe(40);
  expect(g.playerOne.health()).toBe(39);
});
it("wrong player and invalid option cannot change trigger order", () => {
  const g = fixture();
  g.playerOne.play(action);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected order");
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: c.id,
    optionId: c.options[0].id,
  });
  expect(g.state).toEqual(before);
  g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "wrong" });
  expect(g.state).toEqual(before);
  order(g, "Lose");
});

it("three triggers require a complete order before any effect resolves", () => {
  const third: AcClashCard = {
    ...lose,
    id: "order-choice-third",
    name: "Third",
    abilities: [
      {
        kind: "triggered",
        text: "Lose four health",
        trigger: { event: "dealtNonClashDamage" },
        effects: [{ type: "loseHealth", controller: "friendly", amount: 4 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, heal, lose, third, action],
    playerOne: { contender: hero, health: 39, clash: [heal, lose, third], hand: [action] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(action);
  settle(g);
  const first = g.state.pendingChoices[0];
  if (first.kind !== "modal") throw new Error("Expected order");
  const oldHeal = first.options.find((o) => o.label.startsWith("Heal"))?.id;
  order(g, "Heal");
  expect(g.playerOne.health()).toBe(39);
  const second = g.state.pendingChoices[0];
  if (second.kind !== "modal" || !oldHeal) throw new Error("Expected remaining order");
  expect(second.options).toHaveLength(2);
  g.fail({
    type: "resolveChoice",
    playerId: second.playerId,
    choiceId: second.id,
    optionId: oldHeal,
  });
  order(g, "Third");
  expect(g.playerOne.health()).toBe(34);
});
it("a new cascade batch is ordered above already placed effects and survives copying", () => {
  const watcher = (id: string, name: string, amount: number): AcClashCard => ({
    ...body,
    id,
    name,
    abilities: [
      {
        kind: "triggered",
        text: `Lose ${amount} after gaining health`,
        trigger: { event: "contenderGainedHealth" },
        effects: [{ type: "loseHealth", controller: "friendly", amount }],
      },
    ],
  });
  const a = watcher("order-cascade-a", "Cascade A", 2);
  const b = watcher("order-cascade-b", "Cascade B", 3);
  const g = Spec.fromFixture({
    definitions: [hero, heal, lose, a, b, action],
    playerOne: { contender: hero, health: 20, clash: [heal, lose, a, b], hand: [action] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(action);
  settle(g);
  order(g, "Heal");
  expect(g.playerOne.health()).toBe(23);
  expect(g.state.pendingTriggers).toHaveLength(3);
  const saved = Spec.fromState(structuredClone(g.state));
  order(saved, "Cascade B");
  expect(saved.playerOne.health()).toBe(16);
  const losses = saved.state.moveLog.filter(
    (e) => e.type === "effect.health" && e.message.includes("loses"),
  );
  expect(losses.map((e) => e.message.match(/loses (\d+)/)?.[1])).toEqual(["3", "2", "2"]);
  expect(saved.state.responseWindow).toBeNull();
  expect(g.playerOne.health()).toBe(23);
});
it("repeated source effects expose their different event amounts in the order choice", () => {
  const twice: AcActionCard = {
    ...action,
    id: "order-choice-twice",
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
        amount: 1,
        damageType: "non-clash",
      },
      {
        type: "dealDamage",
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
        amount: 2,
        damageType: "non-clash",
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, heal, twice],
    playerOne: { contender: hero, health: 20, clash: [heal], hand: [twice] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(twice);
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal" || !choice.triggerOrder) throw new Error("Expected order");
  expect(choice.options.map((o) => o.label)).toEqual(
    expect.arrayContaining([
      expect.stringContaining("(amount: 1)"),
      expect.stringContaining("(amount: 2)"),
    ]),
  );
  const selected = choice.options.find((o) => o.label.includes("(amount: 2)"));
  if (!selected) throw new Error("Missing second event");
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: selected.id,
  });
  expect(g.playerOne.health()).toBe(26);
});
