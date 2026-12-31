import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const plan = getCard("ac-ac3-050");
const hero: AcContenderCard = {
  id: "plan-hero",
  name: "Magnate, Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "plan-body",
  name: "Magnate, Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
  abilities: [
    {
      kind: "activated",
      text: "Deal one non-clash damage",
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "opponent" },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
};
const other: AcClashCard = { ...body, id: "plan-other", name: "Other", abilities: [] };
const resource: AcActionCard = {
  id: "plan-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const ready: AcActionCard = {
  ...resource,
  id: "plan-ready",
  name: "Ready",
  effects: [
    {
      type: "ready",
      target: {
        type: "card",
        cardTypes: ["clash", "contender"],
        zones: ["clash", "contender"],
        chosen: true,
      },
    },
  ],
};
const control: AcActionCard = {
  ...resource,
  id: "plan-control",
  name: "Control",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "plan-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const prevent: AcActionCard = {
  ...resource,
  id: "plan-prevent",
  name: "Prevent",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "grantProtection",
      target: { type: "contender", controller: "any", chosen: true },
      damageType: "clash",
      duration: "endOfTurn",
    },
  ],
};
const respondBounce: AcActionCard = {
  ...bounce,
  id: "plan-response-bounce",
  name: "Response Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
};
function game(defense = 0) {
  const defender: AcContenderCard = { ...hero, id: "plan-defender", defense };
  return Spec.fromFixture({
    definitions: [
      hero,
      defender,
      body,
      other,
      resource,
      ready,
      control,
      bounce,
      prevent,
      respondBounce,
    ],
    playerOne: {
      contender: hero,
      clash: [body, other],
      hand: [plan, plan, ready, control, bounce],
      resource: [resource, resource, resource, resource],
      deck: Array(8).fill(resource),
    },
    playerTwo: {
      contender: defender,
      clash: [body, { card: other, ready: false }],
      hand: [plan, ready, prevent, respondBounce],
      resource: [resource, resource],
      deck: Array(8).fill(resource),
    },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
it.each(["clash", "contender"])(
  "Diabolical Plan buffs its %s target and draws after that card damages an opposing Contender",
  (kind) => {
    const g = game(),
      target = kind === "clash" ? g.playerOne.at(body, "clash") : g.playerOne.contender();
    g.playerOne.playAndResolve(plan, target);
    g.resolveTriggerOrder();
    expect(g.playerOne.atk(target)).toBe(kind === "clash" ? 5 : 3);
    const before = g.playerOne.handCount();
    g.playerOne.attack(target, g.playerTwo.contender());
    g.clashToDamage();
    g.resolveTriggerOrder();
    expect(g.playerOne.handCount()).toBe(before + 1);
    expect(g.playerTwo.handCount()).toBe(4);
    expect(g.playerOne.zone(g.playerOne.at(plan, "oblivion"))).toBe("oblivion");
  },
);
it("its stated turn duration permits more than one draw", () => {
  const g = game();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before + 1);
  g.playerOne.playAndResolve(ready, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before + 1); // one card spent, two drawn
});
it("two Plans create two independent delayed draws", () => {
  const g = game();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before + 2);
});
it("absorbed clash damage does not trigger the delayed draw", () => {
  const g = game(10);
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before);
});
it("damage to a Clash card does not draw", () => {
  const g = game();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(body, g.playerTwo.at(other, "clash"));
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before);
});
it("non-clash damage dealt by the watched card does not draw", () => {
  const g = game();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.activate(body, 0);
  settle(g);
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.playerTwo.health()).toBe(29);
});
it("damage from another friendly Clash does not draw", () => {
  const g = game();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(other, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before);
});
it("Plan can target an opposing Magnate; taking control still draws for the Action's player", () => {
  const g = game(),
    target = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(plan, target);
  g.resolveTriggerOrder();
  expect(g.playerTwo.atk(target)).toBe(5);
  g.playerOne.playAndResolve(control, target);
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(target, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before + 1);
  expect(g.playerTwo.handCount()).toBe(4);
});
it("a saved-state copy retains the Action's delayed watch", () => {
  const original = game();
  original.playerOne.playAndResolve(plan, original.playerOne.at(body, "clash"));
  original.resolveTriggerOrder();
  const g = Spec.fromState(structuredClone(original.state)),
    before = g.playerOne.handCount();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before + 1);
  expect(original.playerOne.handCount()).toBe(before);
});
it("returning and replaying the watched card clears the delayed watch", () => {
  const g = game();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  g.playerOne.playAndResolve(g.playerOne.at(body, "hand"));
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before);
});
it("the delayed watch expires at turn end", () => {
  const g = game();
  g.playerOne.playAndResolve(plan, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.resolveTriggerOrder();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.resolveTriggerOrder();
  const before = g.playerOne.handCount();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.playerOne.atk(body)).toBe(3);
});
it("an illegal Plan target is rejected before payment", () => {
  const g = game(),
    before = structuredClone(g.state);
  expect(g.playerOne.playFail(plan, g.playerOne.at(other, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(g.playerOne.playFail(plan)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a target that leaves in response does not create a watch", () => {
  const g = game();
  g.playerOne.play(plan, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(respondBounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.delayedClashDamageTriggers).toHaveLength(0);
});
