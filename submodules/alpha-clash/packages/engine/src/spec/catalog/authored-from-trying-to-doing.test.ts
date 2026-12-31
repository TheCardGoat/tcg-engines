import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcClashgroundCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trying = getCard("ac-ac5-059");
const green: AcActionCard = {
  id: "trying-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...green, id: "trying-red", name: "Red", colors: ["red"] };
const body: AcClashCard = {
  id: "trying-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const attack: AcClashCard = { ...body, id: "trying-attack", name: "Attacker" };
const ground: AcClashgroundCard = {
  id: "trying-ground",
  name: "Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 5 },
  abilities: [
    {
      kind: "triggered",
      text: "Draw on Enter",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const cheap: AcClashgroundCard = {
  ...ground,
  id: "trying-cheap",
  name: "Cheap Ground",
  cost: { total: 0 },
  abilities: [],
};
const expensive: AcClashgroundCard = {
  ...ground,
  id: "trying-expensive",
  name: "Expensive Ground",
  cost: { total: 6 },
  abilities: [],
};
const negate: AcActionCard = {
  ...green,
  id: "trying-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const stealGround: AcActionCard = {
  ...negate,
  id: "trying-remove-ground",
  effects: [
    {
      type: "banish",
      target: {
        type: "card",
        cardTypes: ["clashground"],
        zones: ["hand"],
        controller: "opponent",
        chosen: true,
      },
    },
  ],
};
const bounce: AcActionCard = {
  ...negate,
  id: "trying-bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const putGround: AcActionCard = {
  ...green,
  id: "trying-put-ground",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        cardTypes: ["clashground"],
        zones: ["hand"],
        controller: "friendly",
        chosen: true,
      },
      destination: "clashground",
    },
  ],
};
function fixture(
  resources: AcActionCard[] = [green, green, green, green],
  oblivions = 0,
  guarded = false,
) {
  const defender: AcClashCard = guarded
    ? {
        ...body,
        abilities: [
          {
            kind: "static",
            text: "Clashground entry guard",
            moveGuard: {
              target: {
                type: "card",
                cardTypes: ["clashground"],
                zones: ["hand"],
                controller: "friendly",
              },
              destinations: ["clashground"],
            },
          },
        ],
      }
    : body;
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      green,
      red,
      defender,
      attack,
      ground,
      cheap,
      expensive,
      negate,
      stealGround,
      bounce,
      putGround,
    ],
    playerOne: {
      clash: [attack],
      hand: [cheap, negate, stealGround, bounce, putGround],
      oblivion: Array.from({ length: Math.ceil(oblivions / 2) }, () => cheap),
      deck: [green, green],
    },
    playerTwo: {
      clash: [{ card: defender, ready: false }],
      hand: [trying, ground, expensive, cheap],
      resource: resources,
      oblivion: Array.from({ length: Math.floor(oblivions / 2) }, () => cheap),
      deck: [green, green],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function respond(g: Spec, decline = false) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trying, "hand").instanceId,
    targetId: g.playerTwo.at(ground, "hand").instanceId,
    targetIds: [g.playerTwo.at(body, "clash").instanceId],
    declineSelfCostReduction: decline,
  });
}
function start(g: Spec) {
  g.playerOne.attack(attack, g.playerTwo.contender());
}
function readyResources(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.zone === "resource" && c.controller === "player-two" && c.ready,
  ).length;
}
it("uses the printed Quick, attack counter, and four-cost three-green payment", () => {
  expect(trying).toMatchObject({
    name: "From Trying to Doing",
    subtype: "quick",
    cost: { total: 4, pips: { green: 3 } },
    counterTags: ["counter-attack"],
  });
});
it("puts the declared five-cost Clashground into play, readies immediately, locks opponents, and banishes itself", () => {
  const g = fixture();
  start(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.at(ground, "clashground").ready).toBe(true);
  expect(g.playerTwo.at(body, "clash").ready).toBe(true);
  expect(g.playerTwo.at(trying, "banished")).toBeDefined();
  expect(g.state.clashgroundPlayLocks).toEqual([
    { playerIds: ["player-one"], grantedBy: "player-two", expires: "startOfGrantedNextTurn" },
  ]);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "hand" && c.definitionId === green.id,
    ),
  ).toHaveLength(1);
  expect(readyResources(g)).toBe(0);
});
it.each([0, 1, 2, 3, 4])(
  "counts %i Clashgrounds across both Oblivions for colored reduction",
  (count) => {
    const required = 4 - Math.min(3, count);
    const g = fixture(
      Array.from({ length: required }, (_, i) => (i === required - 1 ? red : green)),
      count,
    );
    start(g);
    respond(g);
    settle(g);
    expect(readyResources(g)).toBe(0);
    expect(g.playerTwo.at(trying, "banished")).toBeDefined();
  },
);
it("can decline the optional reduction and pay the full printed cost", () => {
  const g = fixture(undefined, 3);
  start(g);
  respond(g, true);
  settle(g);
  expect(readyResources(g)).toBe(0);
});
it("rejects insufficient colored payment without changing the state", () => {
  const g = fixture([green, green, red, red]);
  start(g);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trying, g.playerTwo.at(ground, "hand"), [g.playerTwo.at(body, "clash")]);
  expect(g.state).toEqual(before);
});
it("rejects a six-cost Clashground, opposing hand, or opposing Clash target before payment", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trying, g.playerTwo.at(expensive, "hand"), [
    g.playerTwo.at(body, "clash"),
  ]);
  g.playerTwo.respondFail(trying, g.playerOne.at(cheap, "hand"), [g.playerTwo.at(body, "clash")]);
  g.playerTwo.respondFail(trying, g.playerTwo.at(ground, "hand"), [
    g.playerOne.at(attack, "clash"),
  ]);
  expect(g.state).toEqual(before);
});
it("requires both printed targets at declaration", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trying, g.playerTwo.at(ground, "hand"));
  expect(g.state).toEqual(before);
});
it("replaces the current Clashground without paying its printed cost", () => {
  const g = fixture();
  g.playerOne.play(cheap);
  settle(g);
  start(g);
  respond(g);
  settle(g);
  expect(g.playerOne.at(cheap, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(ground, "clashground")).toBeDefined();
  expect(readyResources(g)).toBe(0);
});
it("the play lock survives banishment and save/load, then expires at the granting player's next turn", () => {
  const original = fixture();
  start(original);
  respond(original);
  settle(original);
  original.clashToDamage();
  const g = Spec.fromState(structuredClone(original.state));
  expect(g.playerOne.playFail(cheap)).toContain("prevents you from playing Clashgrounds");
  g.playerOne.endTurn();
  expect(g.state.clashgroundPlayLocks).toHaveLength(0);
  g.playerTwo.turn("skip");
  g.playerTwo.play(cheap);
  settle(g);
  expect(g.playerTwo.at(cheap, "clashground")).toBeDefined();
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.play(cheap);
  settle(g);
  expect(g.playerOne.at(cheap, "clashground")).toBeDefined();
});
it("negation prevents readiness, the play lock, and self-banishment", () => {
  const g = fixture();
  start(g);
  respond(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(body, "clash").ready).toBe(false);
  expect(g.playerTwo.at(ground, "hand")).toBeDefined();
  expect(g.state.clashgroundPlayLocks).toHaveLength(0);
  expect(g.playerTwo.at(trying, "oblivion")).toBeDefined();
  expect(readyResources(g)).toBe(0);
});
it("an illegal ready target does not block the ground entry, lock, or self-banishment", () => {
  const g = fixture();
  start(g);
  respond(g);
  g.playerOne.respond(bounce, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.at(body, "hand")).toBeDefined();
  expect(g.playerTwo.at(ground, "clashground")).toBeDefined();
  expect(g.state.clashgroundPlayLocks).toHaveLength(1);
  expect(g.playerTwo.at(trying, "banished")).toBeDefined();
});
it("an illegal ground target skips readiness but still locks and banishes", () => {
  const g = fixture();
  start(g);
  respond(g);
  g.playerOne.respond(stealGround, g.playerTwo.at(ground, "hand"));
  settle(g);
  expect(g.playerTwo.at(ground, "banished")).toBeDefined();
  expect(g.playerTwo.at(body, "clash").ready).toBe(false);
  expect(g.state.clashgroundPlayLocks).toHaveLength(1);
  expect(g.playerTwo.at(trying, "banished")).toBeDefined();
});
it("saves the pending response and resolves its declared instances", () => {
  const original = fixture();
  start(original);
  respond(original);
  const g = Spec.fromState(structuredClone(original.state));
  settle(g);
  expect(g.playerTwo.at(ground, "clashground")).toBeDefined();
  expect(g.playerTwo.at(body, "clash").ready).toBe(true);
  expect(g.playerTwo.at(trying, "banished")).toBeDefined();
  expect(original.playerTwo.at(body, "clash").ready).toBe(false);
});
it("records actual entry, readiness, play prohibition, and self-banishment publicly", () => {
  const g = fixture();
  start(g);
  respond(g);
  settle(g);
  for (const type of [
    "effect.putIntoPlay",
    "effect.ready",
    "effect.forbidClashgroundPlays",
    "effect.banish",
  ])
    expect(g.state.moveLog.some((e) => e.type === type && e.public)).toBe(true);
});

it("a guarded entry skips readiness but retains the separate lock and banishment", () => {
  const g = fixture(undefined, 0, true);
  start(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.at(ground, "hand")).toBeDefined();
  expect(g.playerTwo.at(body, "clash").ready).toBe(false);
  expect(g.state.clashgroundPlayLocks).toHaveLength(1);
  expect(g.playerTwo.at(trying, "banished")).toBeDefined();
  expect(g.state.moveLog.some((entry) => entry.type === "effect.putIntoPlay")).toBe(false);
});
it("the play prohibition permits putting a Clashground into play through an effect", () => {
  const g = fixture();
  start(g);
  respond(g);
  settle(g);
  g.clashToDamage();
  expect(g.playerOne.playFail(cheap)).toContain("prevents you from playing Clashgrounds");
  g.playerOne.play(putGround, g.playerOne.at(cheap, "hand"));
  settle(g);
  expect(g.playerOne.at(cheap, "clashground")).toBeDefined();
  expect(g.state.clashgroundPlayLocks).toHaveLength(1);
});
