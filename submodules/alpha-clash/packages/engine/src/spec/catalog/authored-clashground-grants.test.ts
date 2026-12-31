import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { hasKeyword } from "../../index.ts";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const stage = getCard("ac-ac4-036"),
  dominion = getCard("ac-ac4-120"),
  stand = getCard("ac-ac4-089");
const hero: AcContenderCard = {
  id: "ground-grant-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const earth: AcClashCard = {
  id: "ground-grant-earth",
  name: "Earth",
  cardType: "clash",
  colors: [],
  planet: "Earth",
  cost: { total: 0 },
  attack: 2,
  defense: 5,
};
const mars: AcClashCard = { ...earth, id: "ground-grant-mars", name: "Mars", planet: "Mars" };
const resource: AcActionCard = {
  id: "ground-grant-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "red", "blue"],
  cost: { total: 0 },
  effects: [],
};
const hit: AcActionCard = {
  ...resource,
  id: "ground-grant-hit",
  name: "Hit",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 5,
      damageType: "non-clash",
    },
  ],
};
const remove: AcActionCard = {
  ...resource,
  id: "ground-grant-remove",
  name: "Remove",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"], chosen: true },
    },
  ],
};
function seed(n: number): AcActionCard {
  return {
    ...resource,
    id: `ground-grant-seed-${n}`,
    name: "Seed",
    effects: [
      {
        type: "addCounters",
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
        counter: "streak",
        amount: n,
      },
    ],
  };
}
function game(card = stage) {
  return Spec.fromFixture({
    definitions: [hero, earth, mars, resource, hit, remove, seed(1), seed(2), seed(-1)],
    playerOne: {
      contender: hero,
      clash: [
        { card: earth, ready: false },
        { card: mars, ready: false },
      ],
      hand: [card, hit, hit, remove, seed(1), seed(2), seed(2), seed(-1)],
      resource: Array(6).fill(resource),
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [
        { card: earth, ready: false },
        { card: mars, ready: false },
      ],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it("The Main Stage readies friendly Clash cards and prevents attacks that turn", () => {
  const g = game();
  g.playerOne.playAndResolve(stage);
  expect(g.playerOne.ready(earth)).toBe(true);
  expect(g.playerOne.ready(mars)).toBe(true);
  expect(g.playerTwo.ready(earth)).toBe(false);
  const before = structuredClone(g.state);
  for (const card of [earth, mars]) {
    expect(g.playerOne.attackFail(card, g.playerTwo.contender())).toBeTruthy();
    expect(g.state).toEqual(before);
  }
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(earth, g.playerTwo.contender());
});
it.each(["own", "opposing"])("The Main Stage grants Defeat to the %s Earth Clash", (side) => {
  const g = game();
  g.playerOne.playAndResolve(stage);
  const p = side === "own" ? g.playerOne : g.playerTwo;
  g.playerOne.playAndResolve(hit, p.at(earth, "clash"));
  expect(g.state.pendingChoices[0]?.kind).toBe("target");
  const target = g.playerTwo.at(mars, "clash");
  answer(g, target.instanceId);
  expect(target.exhausted).toBe(true);
  expect(p.zone(earth)).toBe("oblivion");
});
it("The Main Stage grants no Defeat trigger to a non-Earth Clash", () => {
  const g = game();
  g.playerOne.playAndResolve(stage);
  g.playerOne.playAndResolve(hit, g.playerOne.at(mars, "clash"));
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(mars)).toBe("oblivion");
});
it("The Main Stage's Defeat grant ends when it leaves play", () => {
  const g = game();
  g.playerOne.playAndResolve(stage);
  g.playerOne.playAndResolve(remove, g.playerOne.at(stage, "clashground"));
  g.playerOne.playAndResolve(hit, g.playerOne.at(earth, "clash"));
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("War's Dominion creates two correct War Minion tokens for each player", () => {
  const g = game(dominion);
  g.playerOne.playAndResolve(dominion);
  for (const player of ["player-one", "player-two"] as const) {
    const tokens = Object.values(g.state.cards).filter(
      (c) => c.controller === player && c.zone === "clash" && c.isToken,
    );
    expect(tokens).toHaveLength(2);
    for (const token of tokens) {
      const d = g.state.definitions[token.definitionId];
      expect(d.name).toBe("War Minion");
      expect(d.colors).toEqual(["red"]);
      expect(d.cardType).toBe("clash");
      if (d.cardType !== "clash") throw new Error("Expected Clash");
      expect(d.affiliation).toBe("harbinger");
      expect(d.attack).toBe(1);
      expect(d.defense).toBe(1);
      expect(token.owner).toBe(player);
    }
  }
});
it.each(["player-one", "player-two"] as const)(
  "a defeated %s token damages its own Contender",
  (player) => {
    const g = game(dominion);
    g.playerOne.playAndResolve(dominion);
    const token = Object.values(g.state.cards).find(
      (c) => c.controller === player && c.zone === "clash" && c.isToken,
    );
    if (!token) throw new Error("Missing token");
    g.playerOne.playAndResolve(hit, token);
    settle(g);
    expect(g.asPlayer(player).health()).toBe(29);
    expect(g.asPlayer(player === "player-one" ? "player-two" : "player-one").health()).toBe(30);
  },
);
it("War's Dominion does not grant its Defeat damage to nontokens", () => {
  const g = game(dominion);
  g.playerOne.playAndResolve(dominion);
  g.playerOne.playAndResolve(hit, g.playerOne.at(earth, "clash"));
  expect(g.playerOne.health()).toBe(30);
});
it("removing War's Dominion removes the token Defeat grant", () => {
  const g = game(dominion);
  g.playerOne.playAndResolve(dominion);
  g.playerOne.playAndResolve(remove, g.playerOne.at(dominion, "clashground"));
  const token = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "clash");
  if (!token) throw new Error("Missing token");
  g.playerOne.playAndResolve(hit, token);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerTwo.health()).toBe(30);
});
it.each([0, 1, 2])(
  "Frank's Hotdog Stand uses the live two-Counter threshold from starting count=%s",
  (count) => {
    const g = game(stand);
    if (count) g.playerOne.playAndResolve(seed(count), g.playerOne.at(earth, "clash"));
    g.playerOne.playAndResolve(stand, g.playerOne.at(earth, "clash"));
    const card = g.playerOne.at(earth, "clash");
    expect(card.counters.streak).toBe(count + 1);
    expect(hasKeyword(g.state, card.instanceId, "fortitude")).toBe(count >= 1);
  },
);
it("Frank's grant applies to opposing Earth Clash cards, but not non-Earth cards", () => {
  const g = game(stand);
  g.playerOne.playAndResolve(seed(2), g.playerTwo.at(earth, "clash"));
  g.playerOne.playAndResolve(seed(2), g.playerOne.at(mars, "clash"));
  g.playerOne.playAndResolve(stand, g.playerOne.at(mars, "clash"));
  expect(hasKeyword(g.state, g.playerTwo.at(earth, "clash").instanceId, "fortitude")).toBe(true);
  expect(hasKeyword(g.state, g.playerOne.at(mars, "clash").instanceId, "fortitude")).toBe(false);
});
it("removing Frank's Stand removes Fortitude but leaves its Enter Counter", () => {
  const g = game(stand);
  g.playerOne.playAndResolve(seed(1), g.playerOne.at(earth, "clash"));
  g.playerOne.playAndResolve(stand, g.playerOne.at(earth, "clash"));
  g.playerOne.playAndResolve(remove, g.playerOne.at(stand, "clashground"));
  expect(hasKeyword(g.state, g.playerOne.at(earth, "clash").instanceId, "fortitude")).toBe(false);
  expect(g.playerOne.at(earth, "clash").counters.streak).toBe(2);
});
it("Frank's live Fortitude threshold turns off after a Counter is removed", () => {
  const g = game(stand);
  g.playerOne.playAndResolve(seed(1), g.playerOne.at(earth, "clash"));
  g.playerOne.playAndResolve(stand, g.playerOne.at(earth, "clash"));
  expect(hasKeyword(g.state, g.playerOne.at(earth, "clash").instanceId, "fortitude")).toBe(true);
  g.playerOne.playAndResolve(seed(-1), g.playerOne.at(earth, "clash"));
  expect(hasKeyword(g.state, g.playerOne.at(earth, "clash").instanceId, "fortitude")).toBe(false);
});
it("a copied War's Dominion board retains the token Defeat grant", () => {
  const original = game(dominion);
  original.playerOne.playAndResolve(dominion);
  const g = Spec.fromState(structuredClone(original.state));
  const token = Object.values(g.state.cards).find(
    (c) => c.controller === "player-two" && c.isToken && c.zone === "clash",
  );
  if (!token) throw new Error("Missing token");
  g.playerOne.playAndResolve(hit, token);
  expect(g.playerTwo.health()).toBe(29);
  expect(original.playerTwo.health()).toBe(30);
});
