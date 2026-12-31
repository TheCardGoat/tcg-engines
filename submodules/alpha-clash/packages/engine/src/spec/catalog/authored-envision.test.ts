import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const action = getCard("ac-ac5-065");
const white: AcActionCard = {
  id: "envision-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const first: AcActionCard = { ...white, id: "envision-first", name: "First" };
const second: AcActionCard = { ...white, id: "envision-second", name: "Second" };
const third: AcActionCard = { ...white, id: "envision-third", name: "Third" };
const hero: AcContenderCard = {
  id: "envision-hero",
  name: "Clarity, Ageless Defender",
  cardType: "contender",
  colors: ["white"],
  health: 30,
  attack: 0,
  defense: 0,
};
const blackHero: AcContenderCard = {
  ...hero,
  id: "envision-black-hero",
  name: "Clarity, Ready for Trials",
  colors: ["black"],
};
const wrong: AcContenderCard = { ...hero, id: "envision-wrong", name: "Death, the Harbinger" };
const body: AcClashCard = {
  id: "envision-body",
  name: "Body",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 0 },
  attack: 5,
  defense: 8,
};
const safe: AcClashCard = { ...body, id: "envision-safe", keywords: ["safeguard"] };
const firm: AcClashCard = { ...body, id: "envision-firm", keywords: ["fortitude"] };
const bounce: AcActionCard = {
  ...white,
  id: "envision-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "envision-negate", effects: [{ type: "negate" }] };
function fixture(contender = hero, deck = 3, resources = 1, defenseStep = false, health = 20) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      white,
      first,
      second,
      third,
      hero,
      contender,
      blackHero,
      wrong,
      body,
      safe,
      firm,
      bounce,
      negate,
    ],
    playerOne: {
      contender,
      health,
      hand: [action],
      resource: Array.from({ length: resources }, () => white),
      clash: [body],
      deck: [first, second, third].slice(0, deck),
    },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [action, bounce, negate],
      resource: [white],
      clash: [body, safe, firm],
      deck: [first, second, third],
    },
  });
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  if (defenseStep) g.playerOne.passRound();
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(
  g: Spec,
  mode = 0,
  target = mode === 0 ? g.playerTwo.contender() : g.playerTwo.at(body, "clash"),
) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(action, "hand").instanceId,
    modeIndex: mode,
    targetId: target.instanceId,
  });
  settle(g);
}
function option(g: Spec, name: string, destination: "top" | "bottom") {
  const c = g.state.pendingChoices[0]!;
  if (c.kind !== "modal") throw new Error("Expected Foretell choice");
  const item = c.options.find((o) => o.label === `${name}: ${destination} of deck`)!;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: item.id });
  settle(g);
}
function foretell(g: Spec) {
  while (g.state.pendingChoices.length) {
    const c = g.state.pendingChoices[0]!;
    if (c.kind !== "modal") throw new Error("Expected Foretell choice");
    g.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: c.options[0]!.id,
    });
    settle(g);
  }
}
it("declares its health mode before Foretell and applies health only after ordering", () => {
  const g = fixture();
  play(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
  option(g, "Second", "top");
  expect(g.playerTwo.health()).toBe(20);
  option(g, "First", "bottom");
  expect(g.playerOne.health()).toBe(22);
  expect(g.playerTwo.health()).toBe(18);
  expect(g.state.deckOrder["player-one"]).toEqual([
    g.playerOne.instances(second)[0]!.instanceId,
    g.playerOne.instances(third)[0]!.instanceId,
    g.playerOne.instances(first)[0]!.instanceId,
  ]);
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
});
it("the Clash mode foretells before reducing only its declared target's attack", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  play(g, 1, card);
  expect(g.playerTwo.atk(card)).toBe(5);
  foretell(g);
  expect(g.playerTwo.atk(card)).toBe(3);
  expect(g.playerTwo.dfn(card)).toBe(8);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
});
it("can choose the caster's Contender for both loss and gain", () => {
  const g = fixture();
  play(g, 0, g.playerOne.contender());
  foretell(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.healthLostThisTurn["player-one"]).toBe(2);
  expect(g.state.healthGainedThisTurn["player-one"]).toBe(2);
});
it("caps the caster's health gain at its maximum", () => {
  const g = fixture(hero, 3, 1, false, 29);
  play(g);
  foretell(g);
  expect(g.playerOne.health()).toBe(30);
  expect(g.state.healthGainedThisTurn["player-one"]).toBe(1);
});
it("the named Clarity restriction permits a black Clarity", () => {
  const g = fixture(blackHero);
  play(g);
  foretell(g);
  expect(g.playerOne.health()).toBe(22);
});
it("rejects another Contender before payment", () => {
  const g = fixture(wrong);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      modeIndex: 0,
      targetId: g.playerTwo.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
for (const mode of [undefined, 2])
  it(`rejects a missing or invalid mode: ${mode}`, () => {
    const g = fixture();
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(action, "hand").instanceId,
        modeIndex: mode,
        targetId: g.playerTwo.contender().instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  });
it("each mode requires its own target type before payment", () => {
  for (const mode of [0, 1]) {
    const g = fixture();
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(action, "hand").instanceId,
        modeIndex: mode,
        targetId: (mode === 0 ? g.playerTwo.at(body, "clash") : g.playerTwo.contender()).instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("rejects opposing Safeguard", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      modeIndex: 1,
      targetId: g.playerTwo.at(safe, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Fortitude prevents the reduction but not Foretell", () => {
  const g = fixture();
  const card = g.playerTwo.at(firm, "clash");
  play(g, 1, card);
  expect(g.state.pendingChoices).toHaveLength(1);
  foretell(g);
  expect(g.playerTwo.atk(card)).toBe(5);
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
});
for (const deck of [0, 1])
  it(`Foretell with ${deck} available cards still resolves the chosen mode`, () => {
    const g = fixture(hero, deck);
    play(g);
    foretell(g);
    expect(g.playerOne.health()).toBe(22);
    expect(g.playerTwo.health()).toBe(18);
    expect(g.state.phase.name).not.toBe("complete");
    expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  });
it("a lost Clash target stops the compound Foretell and stat instruction", () => {
  const g = fixture();
  const before = [...g.state.deckOrder["player-one"]];
  const card = g.playerTwo.at(body, "clash");
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(action, "hand").instanceId,
    modeIndex: 1,
    targetId: card.instanceId,
  });
  g.playerTwo.respond(bounce, card);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toEqual(before);
  expect(g.zone(card)).toBe("hand");
});
it("negation prevents Foretell and the health mode", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(action, "hand").instanceId,
    modeIndex: 0,
    targetId: g.playerTwo.contender().instanceId,
  });
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
});
it("the attack reduction expires at end of turn", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  play(g, 1, card);
  foretell(g);
  g.clashToDamage();
  expect(g.playerTwo.atk(card)).toBe(3);
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerTwo.atk(card)).toBe(5);
});
for (const step of [0, 1])
  it(`resumes the chosen mode through saved Foretell step ${step}`, () => {
    const g = fixture();
    play(g);
    if (step) option(g, "First", "bottom");
    const resumed = Spec.fromState(structuredClone(g.state));
    foretell(resumed);
    expect(resumed.playerOne.health()).toBe(22);
    expect(resumed.playerTwo.health()).toBe(18);
    expect(resumed.state.pendingChoices).toHaveLength(0);
  });
it("works in the defender's Clash Buff step", () => {
  const g = fixture(hero, 3, 1, true);
  g.run({
    type: "playCard",
    playerId: "player-two",
    cardId: g.playerTwo.at(action, "hand").instanceId,
    modeIndex: 1,
    targetId: g.playerOne.at(body, "clash").instanceId,
  });
  settle(g);
  foretell(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
});
it("rejects failed payment before Foretell", () => {
  const g = fixture(hero, 3, 0);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(action, "hand").instanceId,
      modeIndex: 0,
      targetId: g.playerTwo.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
