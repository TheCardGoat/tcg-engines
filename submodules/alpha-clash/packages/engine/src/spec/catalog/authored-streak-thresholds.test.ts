import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { hasKeyword } from "../../index.ts";
import { Spec } from "../../testing/index.ts";

const speed = getCard("ac-ac3-107"),
  storm = getCard("ac-ac3-108"),
  shield = getCard("ac-ac3-109");
const hero: AcContenderCard = {
  id: "threshold-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const streak: AcClashCard = {
  id: "threshold-streak",
  name: "Mean-Streak, Fixture",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const other: AcClashCard = { ...streak, id: "threshold-other", name: "Other" };
const resource: AcActionCard = {
  id: "threshold-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "threshold-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const counter: AcActionCard = {
  ...resource,
  id: "threshold-counter",
  name: "Counter",
  subtype: "quick",
  counterTags: ["counter-play"],
};
function seed(amount: number): AcActionCard {
  return {
    ...resource,
    id: `threshold-seed-${amount}`,
    name: `Seed ${amount}`,
    effects: [
      { type: "addCounters", target: { type: "card", chosen: true }, counter: "streak", amount },
    ],
  };
}
function game(card = speed, count = 0) {
  const add = seed(count);
  const g = Spec.fromFixture({
    definitions: [hero, streak, other, resource, add, bounce, counter],
    playerOne: {
      contender: hero,
      clash: [streak, other],
      hand: [add, card, bounce, resource],
      resource: [resource, resource, resource, resource],
      deck: Array(8).fill(resource),
    },
    playerTwo: {
      contender: hero,
      clash: [streak, other],
      hand: [bounce, resource, counter],
      deck: Array(8).fill(resource),
    },
  });
  g.playerOne.playAndResolve(add, g.playerOne.at(other, "clash"));
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing selection");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
it.each([0, 4, 5, 7])(
  "Speeding Up uses the threshold of %s, names, and friendly Clash scope",
  (count) => {
    const g = game(speed, count);
    g.playerOne.playAndResolve(speed);
    expect(g.playerOne.atk(streak)).toBe(count >= 5 ? 5 : 4);
    expect(g.playerOne.dfn(streak)).toBe(10);
    expect(g.playerOne.atk(other)).toBe(3);
    expect(g.playerTwo.atk(streak)).toBe(3);
    g.playerOne.endTurn();
    expect(g.playerOne.atk(streak)).toBe(3);
  },
);
it("Speeding Up sums counters across friendly Clash cards", () => {
  const second = Spec.fromFixture({
    definitions: [hero, streak, other, resource, seed(2), seed(3)],
    playerOne: {
      contender: hero,
      clash: [streak, other],
      hand: [seed(2), seed(3), speed],
      resource: [resource, resource],
    },
    playerTwo: { contender: hero },
  });
  second.playerOne.playAndResolve(seed(2), second.playerOne.at(streak, "clash"));
  second.playerOne.playAndResolve(seed(3), second.playerOne.at(other, "clash"));
  second.playerOne.playAndResolve(speed);
  expect(second.playerOne.atk(streak)).toBe(5);
});
it.each([0, 2, 3, 4, 5, 6, 7, 8])("Streak Storm applies each reached tier at %s", (count) => {
  const g = game(storm, count),
    before = g.playerOne.handCount();
  g.playerOne.playAndResolve(storm);
  const reduction = count >= 7 ? 2 : count >= 5 ? 1 : 0;
  expect(g.playerOne.handCount()).toBe(before - 1 + (count >= 3 ? 1 : 0) + (count >= 7 ? 1 : 0));
  for (const card of [streak, other]) {
    expect(g.playerTwo.atk(card)).toBe(3 - reduction);
    expect(g.playerTwo.dfn(card)).toBe(10 - reduction);
    expect(g.playerOne.atk(card)).toBe(3);
  }
  g.playerOne.endTurn();
  expect(g.playerTwo.atk(streak)).toBe(3);
  expect(g.playerTwo.dfn(streak)).toBe(10);
});
function respond(count: number) {
  const g = game(shield, count);
  g.playerOne.play(resource);
  g.playerTwo.respond(counter);
  g.playerOne.respond(shield, g.playerOne.at(streak, "clash"));
  settle(g);
  return g;
}
it("Streak Shield removes from another Clash and protects only its declared target", () => {
  const g = respond(2);
  choose(g, "Other");
  expect(g.playerOne.at(other, "clash").counters.streak).toBe(1);
  expect(hasKeyword(g.state, g.playerOne.at(streak, "clash").instanceId, "safeguard")).toBe(true);
  expect(hasKeyword(g.state, g.playerOne.at(other, "clash").instanceId, "safeguard")).toBe(false);
  g.playerOne.endTurn();
  expect(hasKeyword(g.state, g.playerOne.at(streak, "clash").instanceId, "safeguard")).toBe(false);
});
it("Streak Shield grants no protection when no Streak Counter can be removed", () => {
  const g = respond(0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(hasKeyword(g.state, g.playerOne.at(streak, "clash").instanceId, "safeguard")).toBe(false);
});
it("Streak Shield's copied selection retains a separate declared target", () => {
  const original = respond(1),
    g = Spec.fromState(structuredClone(original.state));
  choose(g, "Other");
  expect(g.playerOne.at(other, "clash").counters.streak).toBe(0);
  expect(hasKeyword(g.state, g.playerOne.at(streak, "clash").instanceId, "safeguard")).toBe(true);
  expect(original.playerOne.at(other, "clash").counters.streak).toBe(1);
});
it("Streak Shield rejects non-Mean-Streak, opposing and Contender targets before payment", () => {
  const g = game(shield, 1);
  g.playerOne.play(resource);
  g.playerTwo.respond(counter);
  const before = structuredClone(g.state);
  for (const target of [
    g.playerOne.at(other, "clash"),
    g.playerTwo.at(streak, "clash"),
    g.playerOne.contender(),
  ]) {
    expect(g.playerOne.respondFail(shield, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("Streak Shield fails when its sole target leaves before resolution", () => {
  const g = game(shield, 1);
  g.playerOne.play(resource);
  g.playerTwo.respond(counter);
  g.playerOne.respond(shield, g.playerOne.at(streak, "clash"));
  g.playerTwo.respond(bounce, g.playerOne.at(streak, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(other, "clash").counters.streak).toBe(1);
  expect(hasKeyword(g.state, g.playerOne.hand(streak).instanceId, "safeguard")).toBe(false);
});
it("threshold totals exclude opposing Clash and friendly cards outside the Clash zone", () => {
  const g = Spec.fromFixture({
    definitions: [hero, streak, other, resource, seed(5)],
    playerOne: {
      contender: hero,
      clash: [streak],
      hand: [seed(5), seed(5), speed],
      resource: [resource, resource],
    },
    playerTwo: { contender: hero, clash: [other] },
  });
  g.playerOne.playAndResolve(seed(5), g.playerTwo.at(other, "clash"));
  g.playerOne.playAndResolve(seed(5), g.playerOne.contender());
  g.playerOne.playAndResolve(speed);
  expect(g.playerOne.atk(streak)).toBe(4);
});
it("Speeding Up checks the counter total at resolution after a responding bounce", () => {
  const g = game(speed, 5);
  g.playerOne.play(speed);
  g.playerTwo.respond(bounce, g.playerOne.at(other, "clash"));
  settle(g);
  expect(g.playerOne.atk(streak)).toBe(4);
});
it("Streak Shield can remove from its protection target", () => {
  const add = seed(1);
  const g = Spec.fromFixture({
    definitions: [hero, streak, resource, add, counter],
    playerOne: {
      contender: hero,
      clash: [streak],
      hand: [add, resource, shield],
      resource: [resource],
    },
    playerTwo: { contender: hero, hand: [counter] },
  });
  g.playerOne.playAndResolve(add, g.playerOne.at(streak, "clash"));
  g.playerOne.play(resource);
  g.playerTwo.respond(counter);
  g.playerOne.respond(shield, g.playerOne.at(streak, "clash"));
  settle(g);
  choose(g, streak.name);
  expect(g.playerOne.at(streak, "clash").counters.streak).toBe(0);
  expect(hasKeyword(g.state, g.playerOne.at(streak, "clash").instanceId, "safeguard")).toBe(true);
});
it("Streak Shield rejects a selection by the other player without a state change", () => {
  const g = respond(1),
    c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing selection");
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: c.id,
      optionId: c.options[0].id,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  choose(g, "Other");
});
