import { expect, it } from "vite-plus/test";
import { action, clashCard, contender, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const war = getCard("ac-ac5-133");
const resource = getCard("ac-ac2-112");
const hero = contender({
  id: "bloodlust-hero",
  name: "Hero",
  affiliation: "harbinger",
  colors: ["red"],
  health: 30,
  attack: 1,
  defense: 0,
});
const maker = action({
  id: "bloodlust-maker",
  name: "Make tokens",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      amount: 3,
      token: {
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 3,
      },
    },
  ],
});
const bounce = action({
  id: "bloodlust-bounce",
  name: "Return War",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash"], nameIncludes: "Bloodlust Commander" },
    },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function setup(inPlay = true) {
  const g = Spec.fromFixture({
    definitions: [hero, maker, bounce],
    turnNumber: 4,
    playerOne: {
      contender: hero,
      clash: inPlay ? [war] : [],
      hand: [maker, bounce, ...(inPlay ? [] : [war])],
      resource: [resource, resource, resource],
      deck: [resource, resource, resource, resource],
    },
    playerTwo: { contender: hero, deck: [resource, resource, resource] },
  });
  g.playerOne.play(maker);
  settle(g);
  return g;
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.isToken && c.zone === "clash" && c.controller === "player-one",
  );
}
function hit(g: Spec, index: number) {
  g.playerOne.attack(tokens(g)[index], g.playerTwo.contender());
  g.clashToDamage();
  settle(g);
  expect(g.state.clash).toBeNull();
}
it("War entering after the first qualifying hit cannot reward a later hit", () => {
  const g = setup(false);
  hit(g, 0);
  expect(g.playerOne.handCount()).toBe(2);
  g.playerOne.play(war);
  settle(g);
  const before = g.playerOne.handCount();
  hit(g, 1);
  expect(g.playerOne.handCount()).toBe(before);
});
it("returning and replaying War does not reset the turn's first qualifying hit", () => {
  const g = setup();
  hit(g, 0);
  expect(g.playerOne.handCount()).toBe(2);
  g.playerOne.play(bounce);
  settle(g);
  g.playerOne.play(war);
  settle(g);
  const before = g.playerOne.handCount();
  hit(g, 1);
  expect(g.playerOne.handCount()).toBe(before);
});
it("War draws only for the first qualifying hit and refreshes that history each turn", () => {
  const g = setup();
  const before = g.playerOne.handCount();
  hit(g, 0);
  hit(g, 1);
  expect(g.playerOne.handCount()).toBe(before + 1);
  g.playerOne.endTurn();
  settle(g);
  if (g.state.phase.name === "expansion") g.playerTwo.pass();
  g.playerTwo.endTurn();
  settle(g);
  if (g.state.phase.name === "expansion") g.playerOne.pass();
  const next = g.playerOne.handCount();
  hit(g, 0);
  expect(g.playerOne.handCount()).toBe(next + 1);
});
it("the first hit survives a JSON save made before War enters play", () => {
  const g = setup(false);
  hit(g, 0);
  const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  restored.playerOne.play(war);
  settle(restored);
  const before = restored.playerOne.handCount();
  hit(restored, 1);
  expect(restored.playerOne.handCount()).toBe(before);
});
it.each(["non-token", "other-affiliation", "prevented"])(
  "a %s hit does not consume War's first qualifying event",
  (kind) => {
    const body = clashCard({
      id: "bloodlust-body",
      name: "Non-token Harbinger",
      affiliation: "harbinger",
      colors: [],
      cost: { total: 0 },
      attack: 1,
      defense: 3,
    });
    const other = action({
      id: "bloodlust-other",
      name: "Other token",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [
        {
          type: "createTokens",
          amount: 1,
          token: {
            name: "Alpha token",
            cardType: "clash",
            affiliation: "alpha",
            attack: 1,
            defense: 3,
          },
        },
      ],
    });
    const shield = action({
      id: "bloodlust-shield",
      name: "Shield",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [
        {
          type: "preventNextDamage",
          target: { type: "contender", controller: "opponent" },
          amount: 1,
          damageType: "clash",
          duration: "endOfTurn",
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [hero, body, maker, other, shield],
      playerOne: {
        contender: hero,
        clash: [war, body],
        hand: [maker, other, shield],
        deck: [resource, resource],
      },
      playerTwo: { contender: hero },
    });
    g.playerOne.play(maker);
    settle(g);
    let first = g.playerOne.at(body, "clash");
    if (kind === "other-affiliation") {
      g.playerOne.play(other);
      settle(g);
      first = Object.values(g.state.cards).find(
        (c) => c.isToken && g.state.definitions[c.definitionId].name === "Alpha token",
      )!;
    } else if (kind === "prevented") {
      g.playerOne.play(shield);
      settle(g);
      first = tokens(g)[0];
    }
    const before = g.playerOne.handCount();
    g.playerOne.attack(first, g.playerTwo.contender());
    g.clashToDamage();
    settle(g);
    expect(g.playerOne.handCount()).toBe(before);
    hit(g, 1);
    expect(g.playerOne.handCount()).toBe(before + 1);
  },
);
it("each controller has its own first hit, including a token's defending counterstrike", () => {
  const both = action({
    ...maker,
    id: "bloodlust-both",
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
          defense: 3,
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [hero, both],
    playerOne: { contender: hero, clash: [war], hand: [both], deck: [resource, resource] },
    playerTwo: { contender: hero, clash: [war], deck: [resource, resource] },
  });
  g.playerOne.play(both);
  settle(g);
  hit(g, 0);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(0);
  const blocker = Object.values(g.state.cards).find(
    (c) => c.isToken && c.controller === "player-two",
  )!;
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([blocker]);
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.handCount()).toBe(1);
});
it.each([true, false])(
  "War creates a printed War Minion on attack only with a Harbinger Contender (%s)",
  (harbinger) => {
    const leader = contender({
      ...hero,
      id: "bloodlust-leader",
      affiliation: harbinger ? "harbinger" : "alpha",
    });
    const g = Spec.fromFixture({
      definitions: [leader],
      playerOne: { contender: leader, clash: [war] },
    });
    g.playerOne.attack(war, g.playerTwo.contender());
    settle(g);
    expect(tokens(g)).toHaveLength(harbinger ? 1 : 0);
    if (harbinger)
      expect(g.state.definitions[tokens(g)[0].definitionId]).toMatchObject({
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      });
  },
);
it.each([true, false])(
  "War checks the Harbinger condition at declaration and resolution (initially: %s)",
  (startsHarbinger) => {
    const front = contender({
      ...hero,
      id: "bloodlust-front",
      affiliation: "harbinger",
      otherFaceId: "bloodlust-back",
    });
    const back = contender({
      ...hero,
      id: "bloodlust-back",
      affiliation: "alpha",
      otherFaceId: front.id,
    });
    const flipper = clashCard({
      id: "bloodlust-flipper",
      name: "Flipper",
      affiliation: "alpha",
      colors: [],
      cost: { total: 0 },
      attack: 1,
      defense: 8,
      abilities: [
        {
          kind: "triggered",
          text: "Flip the Contender",
          trigger: { event: "attackDeclared" },
          observer: { controller: "friendly", nameIncludes: "Bloodlust Commander" },
          effects: [{ type: "flipContender", controller: "friendly" }],
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [front, back, flipper],
      playerOne: { contender: startsHarbinger ? front : back, clash: [war, flipper] },
    });
    g.playerOne.attack(war, g.playerTwo.contender());
    settle(g);
    if (startsHarbinger) {
      const c = g.state.pendingChoices[0];
      if (c?.kind !== "modal" || !c.triggerOrder) throw new Error("Expected trigger ordering");
      const flip = c.options.find((o) => o.label.includes("Flip the Contender"));
      if (!flip) throw new Error("Missing flip");
      g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: flip.id });
      settle(g);
    }
    expect(g.playerOne.contender().definitionId).toBe(startsHarbinger ? back.id : front.id);
    expect(tokens(g)).toHaveLength(0);
  },
);
it("War's Exclusive rejects a second copy without payment", () => {
  const g = Spec.fromFixture({
    playerOne: { clash: [war], hand: [war], resource: [resource, resource, resource] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(war)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
