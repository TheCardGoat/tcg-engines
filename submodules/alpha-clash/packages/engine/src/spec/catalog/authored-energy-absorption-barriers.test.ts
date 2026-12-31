import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const energy = getCard("ac-ac1-114");
const hero: AcContenderCard = {
  id: "absorb-barrier-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "absorb-barrier-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const resource: AcActionCard = {
  id: "absorb-barrier-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const damage: AcActionCard = {
  ...resource,
  id: "absorb-barrier-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target,
      amount: 3,
      damageType: "non-clash",
      thenIfDealt: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
    },
    { type: "gainHealth", controller: "friendly", amount: 1 },
  ],
};
function setup(
  amounts: number[],
  kind: "clash" | "non-clash" | "any" = "non-clash",
  opposing = false,
  double = false,
) {
  const barriers: AcActionCard[] = amounts.map((amount, index) => ({
    ...resource,
    id: `absorb-barrier-${index}`,
    name: `Barrier ${index}`,
    effects: [
      { type: "preventNextDamage", target, amount, damageType: kind, duration: "endOfTurn" },
    ],
  }));
  const g = Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, body, resource, damage, ...barriers],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body],
      hand: [energy, energy, damage, damage, ...barriers],
      resource: [resource, resource, resource, resource],
    },
    playerTwo: { contender: hero, health: 20, clash: [body] },
  });
  const card = (opposing ? g.playerTwo : g.playerOne).at(body, "clash");
  g.playerOne.playAndResolve(energy, card);
  if (double) g.playerOne.playAndResolve(energy, card);
  for (const barrier of barriers) g.playerOne.playAndResolve(barrier, card);
  return { g, card };
}
function pick(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Expected prevention choice");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
}
function remaining(card: ReturnType<Spec["playerOne"]["at"]>) {
  return card.temporaryMods.flatMap((m) => (m.damageBarrier ? [m.damageBarrier.remaining] : []));
}
it("Choosing Absorption first preserves the finite barrier and grants the full bonus", () => {
  const { g, card } = setup([1]);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Energy Absorption");
  expect(g.atk(card)).toBe(5);
  expect(g.dfn(card)).toBe(13);
  expect(remaining(card)).toEqual([1]);
  expect(g.playerOne.health()).toBe(21);
});
it("Choosing the one-point barrier first grants only +2/+2 from remaining damage", () => {
  const { g, card } = setup([1]);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 1 non-clash damage");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(remaining(card)).toEqual([0]);
  expect(g.atk(card)).toBe(4);
  expect(g.dfn(card)).toBe(12);
  expect(card.phaseDamage).toBe(0);
  expect(g.playerOne.health()).toBe(21);
  expect(
    g.state.moveLog.some((e) => e.public && e.message.includes("Energy Absorption prevents 2")),
  ).toBe(true);
});
it("A barrier that prevents the entire event gives no Absorption bonus and keeps its balance", () => {
  const { g, card } = setup([5]);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 5 non-clash damage");
  expect(g.atk(card)).toBe(2);
  expect(remaining(card)).toEqual([2]);
  expect(card.phaseDamage).toBe(0);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 2 non-clash damage");
  expect(remaining(card)).toEqual([0]);
  expect(g.atk(card)).toBe(3);
  expect(g.playerOne.health()).toBe(22);
});
it("A spent barrier does not offer another choice on the next damage event", () => {
  const { g, card } = setup([3]);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 3 non-clash damage");
  expect(g.atk(card)).toBe(2);
  g.playerOne.playAndResolve(damage, card);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.atk(card)).toBe(5);
  expect(remaining(card)).toEqual([0]);
});
it("A clash-only barrier is not applicable to Absorption's non-clash prevention", () => {
  const { g, card } = setup([4], "clash");
  g.playerOne.playAndResolve(damage, card);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.atk(card)).toBe(5);
  expect(remaining(card)).toEqual([4]);
});
it("An any-damage barrier can be selected before Absorption", () => {
  const { g, card } = setup([2], "any");
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 2 any damage");
  expect(g.atk(card)).toBe(3);
  expect(remaining(card)).toEqual([0]);
});
it("The victim can order both partial barriers before Absorption", () => {
  const { g, card } = setup([1, 1]);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 1 non-clash damage");
  expect(g.state.pendingChoices).toHaveLength(1);
  expect(remaining(card)).toEqual([1, 1]);
  pick(g, "Prevent next 1 non-clash damage");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(remaining(card)).toEqual([0, 0]);
  expect(g.atk(card)).toBe(3);
  expect(g.dfn(card)).toBe(11);
});
it("Choosing Absorption after one partial barrier leaves the other barrier untouched", () => {
  const { g, card } = setup([1, 1]);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 1 non-clash damage");
  pick(g, "Energy Absorption");
  expect(remaining(card)).toEqual([0, 1]);
  expect(g.atk(card)).toBe(4);
});
it("Two Absorptions still grant only one bonus after a partial barrier", () => {
  const { g, card } = setup([1], "non-clash", false, true);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 1 non-clash damage");
  pick(g, "Energy Absorption");
  expect(g.atk(card)).toBe(4);
  expect(remaining(card)).toEqual([0]);
});
it("A saved intermediate ordering choice preserves selections and spends barriers only at damage resolution", () => {
  const { g, card } = setup([1, 1]);
  g.playerOne.playAndResolve(damage, card);
  pick(g, "Prevent next 1 non-clash damage");
  const copy = Spec.fromState(structuredClone(g.state));
  pick(copy, "Energy Absorption");
  expect(copy.atk(card)).toBe(4);
  expect(remaining(copy.state.cards[card.instanceId])).toEqual([0, 1]);
  expect(remaining(card)).toEqual([1, 1]);
  expect(g.state.pendingChoices).toHaveLength(1);
  expect(copy.playerOne.health()).toBe(21);
});
it("The affected opponent makes each ordering choice and the damage continuation stays with its source", () => {
  const { g, card } = setup([1, 1], "non-clash", true);
  g.playerOne.playAndResolve(damage, card);
  for (let i = 0; i < 2; i++) {
    const c = g.state.pendingChoices[0];
    expect(c.playerId).toBe("player-two");
    const before = structuredClone(g.state);
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "0" });
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "99" });
    expect(g.state).toEqual(before);
    pick(g, "Prevent next 1 non-clash damage");
  }
  expect(g.atk(card)).toBe(3);
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(20);
});
