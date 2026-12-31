import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const areson = getCard("ac-ac7-149");
const red = getCard("ac-ac2-112");
const blue = getCard("ac-ac4-113");
const body = clashCard({
  id: "rising-body",
  name: "Victim",
  affiliation: "alpha",
  colors: [],
  cost: { total: 4 },
  attack: 0,
  defense: 1,
});
const zero = clashCard({
  ...body,
  affiliation: "alpha",
  id: "rising-zero",
  name: "Free victim",
  cost: { total: 0 },
});
const bounce = action({
  id: "rising-bounce",
  name: "Return Areson",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash"], nameIncludes: "Rising Threat" },
    },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function victory(g: Spec, defender = body) {
  g.playerOne.attack(areson, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([defender]);
  g.clashToDamage();
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash");
}
it.each(["friendly", "opponent"])(
  "Areson pays RR and creates the banished %s card's initial cost in Minions",
  (owner) => {
    const g = Spec.fromFixture({
      definitions: [body, bounce],
      playerOne: {
        clash: [areson],
        hand: [bounce],
        oblivion: owner === "friendly" ? [body] : [],
        resource: [red, red],
      },
      playerTwo: { clash: [body], oblivion: owner === "opponent" ? [body] : [] },
    });
    const target = g
      .asPlayer(owner === "friendly" ? "player-one" : "player-two")
      .at(body, "oblivion");
    victory(g);
    expect(g.state.pendingChoices[0]).toMatchObject({ kind: "target" });
    const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(restored, target.instanceId);
    settle(restored);
    expect(restored.state.cards[target.instanceId].zone).toBe("banished");
    expect(restored.playerOne.instances(red).every((c) => c.zone !== "resource" || !c.ready)).toBe(
      true,
    );
    expect(tokens(restored)).toHaveLength(4);
    for (const token of tokens(restored)) {
      expect(restored.state.definitions[token.definitionId]).toMatchObject({
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      });
      expect(restored.atk(token)).toBe(2);
      expect(restored.dfn(token)).toBe(2);
    }
    expect(restored.playerOne.atk(areson)).toBe(7);
    restored.playerOne.play(bounce);
    settle(restored);
    for (const token of tokens(restored)) {
      expect(restored.atk(token)).toBe(1);
      expect(restored.dfn(token)).toBe(1);
    }
  },
);
it("Areson can banish a zero-cost Clash without creating tokens", () => {
  const g = Spec.fromFixture({
    definitions: [body, zero],
    playerOne: { clash: [areson], oblivion: [zero], resource: [red, red] },
    playerTwo: { clash: [body] },
  });
  const target = g.playerOne.at(zero, "oblivion");
  victory(g);
  answer(g, target.instanceId);
  expect(g.state.cards[target.instanceId].zone).toBe("banished");
  expect(tokens(g)).toHaveLength(0);
});
it.each([
  { label: "one resource", resources: [red] },
  { label: "wrong color", resources: [red, blue] },
])("Areson cannot banish with $label", ({ resources }) => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clash: [areson], resource: resources },
    playerTwo: { clash: [body] },
  });
  const target = g.playerTwo.at(body, "clash");
  victory(g);
  answer(g, target.instanceId);
  expect(g.state.cards[target.instanceId].zone).toBe("oblivion");
  expect(tokens(g)).toHaveLength(0);
  expect(
    Object.values(g.state.cards)
      .filter((c) => c.zone === "resource")
      .every((c) => c.ready),
  ).toBe(true);
});
it("Areson's bonuses count exact War Minion tokens on both sides, excluding non-tokens", () => {
  const impostor = clashCard({
    ...body,
    affiliation: "alpha",
    id: "rising-impostor",
    name: "War Minion",
  });
  const maker = action({
    id: "rising-maker",
    name: "Token mix",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "createTokens",
        controller: "any",
        amount: 1,
        token: {
          name: "War Minion",
          cardType: "clash",
          affiliation: "harbinger",
          attack: 1,
          defense: 1,
        },
      },
      {
        type: "createTokens",
        amount: 1,
        token: {
          name: "Greater War Minion",
          cardType: "clash",
          affiliation: "harbinger",
          attack: 1,
          defense: 1,
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [impostor, maker],
    playerOne: { clash: [areson, impostor], hand: [maker] },
  });
  g.playerOne.play(maker);
  settle(g);
  expect(g.playerOne.atk(areson)).toBe(5);
  expect(g.playerOne.atk(impostor)).toBe(0);
  for (const token of tokens(g)) {
    const exact = g.state.definitions[token.definitionId].name === "War Minion";
    expect(g.atk(token)).toBe(exact ? 2 : 1);
    expect(g.dfn(token)).toBe(exact ? 2 : 1);
  }
});
it("a failed banish creates no Minions", () => {
  const guard = clashCard({
    ...body,
    affiliation: "alpha",
    id: "rising-guard",
    name: "Banish guard",
    abilities: [
      {
        kind: "static",
        text: "Oblivion cards cannot be banished",
        moveGuard: {
          target: { type: "card", zones: ["oblivion"], controller: "friendly" },
          destinations: ["banished"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, guard],
    playerOne: { clash: [areson, guard], oblivion: [body], resource: [red, red] },
    playerTwo: { clash: [body] },
  });
  const id = g.playerOne.at(body, "oblivion").instanceId;
  victory(g);
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("oblivion");
  expect(tokens(g)).toHaveLength(0);
});
it("Areson has no Victory when both combatants are defeated", () => {
  const killer = clashCard({ ...body, affiliation: "alpha", id: "rising-killer", attack: 6 });
  const g = Spec.fromFixture({
    definitions: [killer],
    playerOne: { clash: [areson], resource: [red, red] },
    playerTwo: { clash: [killer] },
  });
  victory(g, killer);
  settle(g);
  expect(g.playerOne.zone(areson)).toBe("oblivion");
  expect(g.playerTwo.zone(killer)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(tokens(g)).toHaveLength(0);
  expect(g.playerOne.instances(red).every((c) => c.ready)).toBe(true);
});
it("Areson does not trigger Victory for damage to a Contender", () => {
  const g = Spec.fromFixture({ playerOne: { clash: [areson], resource: [red, red] } });
  g.playerOne.attack(areson, g.playerTwo.contender());
  g.clashToDamage();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(tokens(g)).toHaveLength(0);
  expect(g.playerOne.instances(red).every((c) => c.ready)).toBe(true);
});
it("Areson creates no tokens when a Defeat trigger banishes its declared target first", () => {
  const departing = clashCard({
    ...body,
    affiliation: "alpha",
    id: "rising-departing",
    abilities: [
      {
        kind: "triggered",
        text: "Banish cards from Oblivion",
        trigger: { event: "defeated" },
        effects: [{ type: "banish", target: { type: "card", zones: ["oblivion"] } }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, departing],
    playerOne: { clash: [areson], oblivion: [body], resource: [red, red] },
    playerTwo: { clash: [departing] },
  });
  const id = g.playerOne.at(body, "oblivion").instanceId;
  victory(g, departing);
  answer(g, id);
  settle(g);
  expect(g.state.cards[id].zone).toBe("banished");
  expect(tokens(g)).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Areson's Exclusive rejects a second copy before spending resources", () => {
  const g = Spec.fromFixture({
    playerOne: { clash: [areson], hand: [areson], resource: [red, red, red, red, red] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(areson)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it("Modern Bardaga's existing exact-name static excludes Eternal Dragon tokens", () => {
  const maker = action({
    id: "rising-bardaga-maker",
    name: "Mixed tokens",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "createTokens",
        controller: "any",
        amount: 1,
        token: { name: "War Minion", cardType: "clash", attack: 1, defense: 1 },
      },
      {
        type: "createTokens",
        amount: 1,
        token: {
          name: "Eternal Dragon",
          cardType: "clash",
          affiliation: "dragon",
          attack: 2,
          defense: 2,
        },
      },
    ],
  });
  const modern = getCard("ac-ac7-143");
  const g = Spec.fromFixture({
    definitions: [maker],
    playerOne: { clashground: [modern], hand: [maker] },
  });
  g.playerOne.play(maker);
  settle(g);
  for (const token of tokens(g)) expect(g.dfn(token)).toBe(2);
});
