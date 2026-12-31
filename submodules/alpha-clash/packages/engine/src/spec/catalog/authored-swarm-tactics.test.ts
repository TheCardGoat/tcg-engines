import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const tactics = getCard("ac-ac3-136");
const hero: AcContenderCard = {
  id: "tactics-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "tactics-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const incoming: AcClashCard = {
  ...body,
  id: "tactics-incoming",
  name: "Incoming",
  cost: { total: 3 },
};
const resource: AcActionCard = {
  id: "tactics-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const negate: AcActionCard = {
  ...resource,
  id: "tactics-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "tactics-bounce",
  name: "Bounce Incoming",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["standby"], chosen: true },
    },
  ],
};
function game(cost = 3, free = false, resources = 4) {
  const card: AcClashCard = {
    ...incoming,
    cost: { total: cost },
    ...(free ? { selfCostReduction: { amount: "all" as const } } : {}),
  };
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, body, card, resource, negate, bounce],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [card, resource, negate, bounce],
      resource: Array.from({ length: cost }, () => resource),
    },
    playerTwo: {
      contender: hero,
      hand: [tactics, incoming],
      resource: Array.from({ length: resources }, () => resource),
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function minions(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.zone === "clash" && c.controller === "player-two" && c.isToken,
  );
}
it.each([0, 1, 3, 5])(
  "Swarm Tactics creates %i ready 1/1 red Harbinger tokens for that initial cost",
  (cost) => {
    const g = game(cost);
    const card = g.playerOne.play(incoming);
    g.playerTwo.respond(tactics);
    settle(g);
    expect(minions(g)).toHaveLength(cost);
    for (const token of minions(g)) {
      expect(token.ready).toBe(true);
      expect(token.owner).toBe("player-two");
      expect(g.atk(token)).toBe(1);
      expect(g.dfn(token)).toBe(1);
      expect(g.state.definitions[token.definitionId]).toMatchObject({
        name: "War Minion",
        colors: ["red"],
        affiliation: "harbinger",
      });
    }
    expect(g.zone(card)).toBe("clash");
  },
);
it("The count uses printed initial cost even when the Clash is played for free", () => {
  const g = game(3, true);
  g.playerOne.play(incoming);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && !c.ready,
    ),
  ).toHaveLength(0);
  g.playerTwo.respond(tactics);
  settle(g);
  expect(minions(g)).toHaveLength(3);
});
it("Returning the answered card from Standby does not erase the captured count", () => {
  const g = game();
  const card = g.playerOne.play(incoming);
  g.playerTwo.respond(tactics);
  g.playerOne.respond(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(minions(g)).toHaveLength(3);
});
it("Negating Swarm Tactics creates no tokens", () => {
  const g = game();
  g.playerOne.play(incoming);
  g.playerTwo.respond(tactics);
  g.playerOne.respond(negate);
  settle(g);
  expect(minions(g)).toHaveLength(0);
});
it("The snapshot and token result survive a saved Standby copy", () => {
  const g = game();
  g.playerOne.play(incoming);
  g.playerTwo.respond(tactics);
  expect(g.state.standby.at(-1)?.answeredPlayInitialCost).toBe(3);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(minions(copy)).toHaveLength(3);
  expect(minions(g)).toHaveLength(0);
});
it("A supplied X value rejects without changing the printed cost count", () => {
  const g = game();
  g.playerOne.play(incoming);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(tactics, "hand").instanceId,
      xValue: 99,
    }),
  ).toContain("no [X]");
  expect(g.state).toEqual(before);
  g.playerTwo.respond(tactics);
  settle(g);
  expect(minions(g)).toHaveLength(3);
});
it("The created ready tokens can obstruct the next incoming attack", () => {
  const g = game();
  g.playerOne.play(incoming);
  g.playerTwo.respond(tactics);
  settle(g);
  const token = minions(g)[0];
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([token]);
  expect(g.state.clash?.obstructors).toEqual([token.instanceId]);
});
it.each(["non-Clash", "own play", "cost"])(
  "Swarm Tactics rejects %s without payment or mutation",
  (invalid) => {
    const g = game(3, false, invalid === "cost" ? 3 : 4);
    if (invalid === "non-Clash") g.playerOne.play(resource);
    else if (invalid === "own play") {
      g.playerOne.endTurn();
      g.playerTwo.passRound();
      g.playerTwo.play(incoming);
      g.playerOne.pass();
    } else g.playerOne.play(incoming);
    const before = structuredClone(g.state);
    g.playerTwo.respondFail(tactics);
    expect(g.state).toEqual(before);
  },
);
