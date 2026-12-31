import { expect, it } from "vite-plus/test";
import { action, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const gauntlets = getCard("ac-sotv-043");
const war = getCard("ac-ac2-098");
const red = getCard("ac-ac2-112");
function maker(
  id: string,
  amount = 1,
  controller: "friendly" | "opponent" = "friendly",
  name = "War Minion",
) {
  return action({
    id,
    name: id,
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "createTokens",
        amount,
        controller,
        token: {
          cardType: "clash",
          name,
          colors: ["red"],
          affiliation: "harbinger",
          attack: 1,
          defense: 1,
        },
      },
    ],
  });
}
const make = maker("gauntlet-make");
const zero = maker("gauntlet-zero", 0);
const other = maker("gauntlet-other", 1, "friendly", "Eternal Dragon");
const give = maker("gauntlet-give", 1, "opponent");
const bounce = action({
  id: "gauntlet-bounce",
  name: "Return Gauntlets",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        zones: ["accessory"],
        nameIncludes: "Gauntlets",
      },
    },
  ],
});
function setup(portalOpen = true) {
  return Spec.fromFixture({
    definitions: [make, zero, other, give, bounce],
    portalOpen,
    playerOne: {
      contender: war,
      accessory: [gauntlets],
      hand: [make, make, make, zero, other, give, bounce],
      resource: [red, red, red, red],
      deck: [red, red],
    },
    playerTwo: { contender: war, hand: [make, give], deck: [red, red] },
  });
}
function count(g: Spec, playerId = "player-one") {
  return Object.values(g.state.cards).filter(
    (c) =>
      c.controller === playerId &&
      c.isToken &&
      c.zone === "clash" &&
      g.state.definitions[c.definitionId].name === "War Minion",
  ).length;
}
function attach(g: Spec) {
  g.playerOne.attach(gauntlets, g.playerOne.contender());
}
function play(g: Spec, card = make) {
  g.playerOne.playAndResolve(g.playerOne.instances(card).find((c) => c.zone === "hand")!);
}
it("Gauntlets does not treat creation before attachment as a new first event", () => {
  const g = setup();
  play(g);
  attach(g);
  play(g);
  expect(count(g)).toBe(2);
});
it("Gauntlets does not reset first creation after returning, replaying and reattaching", () => {
  const g = setup();
  attach(g);
  play(g);
  expect(count(g)).toBe(2);
  play(g, bounce);
  g.playerOne.playAndResolve(gauntlets);
  attach(g);
  play(g);
  expect(count(g)).toBe(3);
});
it("Gauntlets counts the first creation while the Portal is closed", () => {
  const g = setup(false);
  attach(g);
  play(g);
  g.playerOne.activatePortal();
  play(g);
  expect(count(g)).toBe(2);
});
it("Gauntlets ignores zero creation and other names, and persists first creation through JSON", () => {
  const g = setup();
  attach(g);
  play(g, zero);
  play(g, other);
  play(g);
  expect(count(g)).toBe(2);
  const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  play(restored);
  expect(count(restored)).toBe(3);
});
it("Gauntlets follows the effect controller even when the effect gives tokens to the opponent", () => {
  const g = setup();
  attach(g);
  play(g, give);
  expect(count(g, "player-two")).toBe(2);
  play(g);
  expect(count(g)).toBe(1);
});
it("Gauntlets resets each turn, including the opponent's turn", () => {
  const quick = action({
    id: "gauntlet-quick",
    name: "Quick creation",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: make.effects,
  });
  const g = Spec.fromFixture({
    definitions: [quick, make],
    portalOpen: true,
    playerOne: {
      contender: war,
      accessory: [gauntlets],
      resource: [red, red],
      hand: [make, quick],
      deck: [red, red],
    },
    playerTwo: { hand: [make], deck: [red, red] },
  });
  attach(g);
  play(g);
  expect(count(g)).toBe(2);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.play(make);
  g.playerOne.respond(quick);
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(count(g)).toBe(4);
  expect(count(g, "player-two")).toBe(1);
});
it.each([0, 1, 2, 3])("Gauntlets pays exactly max(0, 2 - %i) red attach resources", (amount) => {
  const create = maker(`gauntlet-discount-${amount}`, amount);
  const g = Spec.fromFixture({
    definitions: [create],
    playerOne: { contender: war, accessory: [gauntlets], hand: [create], resource: [red, red] },
  });
  g.playerOne.playAndResolve(create);
  attach(g);
  expect(g.playerOne.instances(red).filter((c) => c.zone === "resource" && !c.ready)).toHaveLength(
    Math.max(0, 2 - amount),
  );
});
it("Gauntlets cannot replace a required red attach pip with blue", () => {
  const blue = getCard("ac-ac4-113");
  const g = Spec.fromFixture({
    playerOne: { contender: war, accessory: [gauntlets], resource: [red, blue] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.attachFail(gauntlets, g.playerOne.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Gauntlets does not discount attachment for other token names or opponents' Minions", () => {
  const g = setup();
  play(g, other);
  play(g, give);
  attach(g);
  expect(g.playerOne.instances(red).filter((c) => c.zone === "resource" && !c.ready)).toHaveLength(
    2,
  );
});
it("Gauntlets ignores a same-name Accessory token creation", () => {
  const accessory = action({
    id: "gauntlet-accessory-maker",
    name: "Accessory maker",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      { type: "createTokens", amount: 1, token: { cardType: "accessory", name: "War Minion" } },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [accessory, make],
    portalOpen: true,
    playerOne: {
      contender: war,
      accessory: [gauntlets],
      resource: [red, red],
      hand: [accessory, make],
    },
  });
  attach(g);
  g.playerOne.playAndResolve(accessory);
  expect(
    Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "accessory"),
  ).toHaveLength(1);
  play(g);
  expect(count(g)).toBe(2);
});
