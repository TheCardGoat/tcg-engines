import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const life = getCard("ac-ac5-088");
const white: AcActionCard = {
  id: "life-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...white, id: "life-red", name: "Red", colors: ["red"] };
const body: AcClashCard = {
  id: "life-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 5, pips: { blue: 4 } },
  attack: 2,
  defense: 8,
  abilities: [
    {
      kind: "triggered",
      text: "Draw on Enter",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const donor: AcClashCard = {
  ...body,
  id: "life-donor",
  name: "Donor",
  colors: ["blue", "red"],
  cost: { total: 5, pips: { blue: 2, red: 1 } },
  abilities: [],
};
const attack: AcClashCard = { ...donor, id: "life-attacker", name: "Attacker", attack: 0 };
const expensive: AcClashCard = {
  ...body,
  id: "life-expensive",
  name: "Expensive",
  cost: { total: 6 },
};
const unrivaled: AcClashCard = {
  ...body,
  id: "life-unrivaled",
  name: "Unrivaled",
  keywords: ["unrivaled"],
};
const negate: AcActionCard = {
  ...white,
  id: "life-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const remove: AcActionCard = {
  ...negate,
  id: "life-remove",
  effects: [
    {
      type: "banish",
      target: { type: "card", zones: ["oblivion"], cardTypes: ["clash"], chosen: true },
    },
  ],
};
const guard: AcActionCard = {
  ...white,
  id: "life-guard",
  effects: [
    {
      type: "preventSendingToOblivion",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
      duration: "endOfTurn",
    },
  ],
};
const bounce: AcActionCard = {
  ...white,
  id: "life-bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
};
function fixture(sacrifice = donor, resources = [white, red]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      white,
      red,
      body,
      sacrifice,
      attack,
      expensive,
      unrivaled,
      negate,
      remove,
      guard,
      bounce,
    ],
    playerOne: {
      clash: [attack],
      hand: [negate, remove, guard, bounce],
      oblivion: [body],
      deck: [white, white],
    },
    playerTwo: {
      clash: [sacrifice],
      hand: [life],
      oblivion: [body, expensive, unrivaled],
      resource: resources,
      deck: [white, white],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.attack(attack, g.playerTwo.contender());
}
function respond(g: Spec, sacrifice = true) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(life, "hand").instanceId,
    targetId: g.playerTwo.at(body, "oblivion").instanceId,
    costReductionSacrificeIds: sacrifice ? [g.playerTwo.at(donor, "clash").instanceId] : [],
  });
}
it("uses the printed five-cost four-white Quick, sacrifice wording, and self-banishment", () => {
  expect(life).toMatchObject({
    subtype: "quick",
    cost: { total: 5, pips: { white: 4 } },
    counterTags: ["counter-attack"],
  });
  expect(life.text).toContain("for each specified resource on that Clash card");
  expect(life.text).toContain("Then banish this card.");
});
it("counts all three colored pips, sends the sacrifice before Standby, and pays the remaining white plus generic", () => {
  const g = fixture();
  start(g);
  respond(g);
  expect(g.playerTwo.at(donor, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(life, "standby")).toBeDefined();
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  settle(g);
  expect(g.playerTwo.at(body, "clash").ready).toBe(true);
  expect(g.playerTwo.at(life, "banished")).toBeDefined();
  expect(g.playerTwo.at(white, "hand")).toBeDefined();
});
it("can omit the sacrifice and pay four white plus one generic resource", () => {
  const g = fixture(donor, [white, white, white, white, red]);
  start(g);
  respond(g, false);
  settle(g);
  expect(g.playerTwo.at(donor, "clash")).toBeDefined();
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.at(life, "banished")).toBeDefined();
});
it.each([0, 1, 2, 3, 4, 5])(
  "uses %i specified resources and caps the white reduction at four",
  (count) => {
    const sacrifice: AcClashCard = {
      ...donor,
      cost: { total: Math.max(6, count), pips: count ? { blue: count } : undefined },
    };
    const remaining = 4 - Math.min(4, count);
    const g = fixture(sacrifice, [...Array.from({ length: remaining }, () => white), red]);
    start(g);
    respond(g);
    settle(g);
    expect(g.playerTwo.at(donor, "oblivion")).toBeDefined();
    expect(g.playerTwo.at(life, "banished")).toBeDefined();
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(0);
  },
);
it("the sacrificed Clash's total cost and number of colors do not determine the reduction", () => {
  const sacrifice: AcClashCard = {
    ...donor,
    cost: { total: 9, pips: { red: 3 } },
    colors: ["red"],
  };
  const g = fixture(sacrifice);
  start(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.at(life, "banished")).toBeDefined();
});
it("requires a target already in Oblivion before the sacrifice payment", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(life, "hand").instanceId,
    targetId: g.playerTwo.at(donor, "clash").instanceId,
    costReductionSacrificeIds: [g.playerTwo.at(donor, "clash").instanceId],
  });
  expect(g.state).toEqual(before);
});
it("rejects opposing, Unrivaled, and six-cost targets before sacrifice or resource payment", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  for (const targetId of [
    g.playerOne.at(body, "oblivion").instanceId,
    g.playerTwo.at(unrivaled, "oblivion").instanceId,
    g.playerTwo.at(expensive, "oblivion").instanceId,
  ])
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(life, "hand").instanceId,
      targetId,
      costReductionSacrificeIds: [g.playerTwo.at(donor, "clash").instanceId],
    });
  expect(g.state).toEqual(before);
});
it("rejects opposing, duplicate, missing, and resource-zone sacrifice ids atomically", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  for (const ids of [
    [g.playerOne.at(attack, "clash").instanceId],
    [g.playerTwo.at(donor, "clash").instanceId, g.playerTwo.at(donor, "clash").instanceId],
    ["missing"],
    [g.playerTwo.at(red, "resource").instanceId],
  ])
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(life, "hand").instanceId,
      targetId: g.playerTwo.at(body, "oblivion").instanceId,
      costReductionSacrificeIds: ids,
    });
  expect(g.state).toEqual(before);
});
it("an insufficient white payment does not consume the sacrifice", () => {
  const g = fixture(donor, [red, red]);
  start(g);
  const before = structuredClone(g.state);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(life, "hand").instanceId,
    targetId: g.playerTwo.at(body, "oblivion").instanceId,
    costReductionSacrificeIds: [g.playerTwo.at(donor, "clash").instanceId],
  });
  expect(g.state).toEqual(before);
});
it("a sending prohibition rejects the chosen sacrifice before payment", () => {
  const g = fixture();
  g.playerOne.play(guard, g.playerTwo.at(donor, "clash"));
  settle(g);
  start(g);
  const before = structuredClone(g.state);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(life, "hand").instanceId,
    targetId: g.playerTwo.at(body, "oblivion").instanceId,
    costReductionSacrificeIds: [g.playerTwo.at(donor, "clash").instanceId],
  });
  expect(g.state).toEqual(before);
});
it("negation retains the paid sacrifice but prevents revival and self-banishment", () => {
  const g = fixture();
  start(g);
  respond(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(donor, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(life, "oblivion")).toBeDefined();
});
it("an illegal target at resolution still allows the separate self-banishment", () => {
  const g = fixture();
  start(g);
  respond(g);
  g.playerOne.respond(remove, g.playerTwo.at(body, "oblivion"));
  settle(g);
  expect(g.playerTwo.at(body, "banished")).toBeDefined();
  expect(g.playerTwo.at(life, "banished")).toBeDefined();
});
it("the revived Clash has no leave replacement or delayed banish", () => {
  const g = fixture();
  start(g);
  respond(g);
  settle(g);
  g.clashToDamage();
  g.playerOne.play(bounce, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.at(body, "hand")).toBeDefined();
  expect(g.state.endOfTurnBanishes).toHaveLength(0);
});
it("saves paid Standby state and resolves the original declared Oblivion object", () => {
  const original = fixture();
  start(original);
  respond(original);
  const g = Spec.fromState(structuredClone(original.state));
  settle(g);
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.at(life, "banished")).toBeDefined();
  expect(original.playerTwo.at(life, "standby")).toBeDefined();
});

it("the revived Clash remains in play after the revival controller's turn ends", () => {
  const g = fixture();
  start(g);
  respond(g);
  settle(g);
  g.clashToDamage();
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  settle(g);
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.at(life, "banished")).toBeDefined();
});
it("a card that cannot be put into play remains in Oblivion while the Action is banished", () => {
  const restricted: AcClashCard = { ...body, cannotPutIntoPlay: true };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [white, red, restricted, donor, attack],
    playerOne: { clash: [attack] },
    playerTwo: { clash: [donor], hand: [life], oblivion: [restricted], resource: [white, red] },
  });
  start(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(life, "banished")).toBeDefined();
});
it("normal Basic Action plays use the same colored sacrifice-cost computation", () => {
  const action: AcActionCard = {
    ...white,
    id: "life-basic-cost",
    cost: { total: 5, pips: { white: 4 } },
    sacrificeCostReduction: { max: 1, color: "white", perCard: "specificResources" },
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [action, donor, white, red],
    playerOne: { clash: [donor], hand: [action], resource: [white, red], deck: [white] },
  });
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(action, "hand").instanceId,
    costReductionSacrificeIds: [g.playerOne.at(donor, "clash").instanceId],
  });
  settle(g);
  expect(g.playerOne.at(donor, "oblivion")).toBeDefined();
  expect(g.playerOne.at(white, "hand")).toBeDefined();
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
});
