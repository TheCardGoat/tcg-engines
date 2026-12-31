import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcAccessoryCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const tower = getCard("ac-ac4-090");
const resource: AcActionCard = {
  id: "rooftop-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue", "red"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "rooftop-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 3, pips: { blue: 2 } },
  attack: 2,
  defense: 4,
  replay: { text: "You may play this card from Oblivion." },
  abilities: [
    { kind: "triggered", text: "Trigger - Banished", trigger: { event: "banished" }, effects: [] },
  ],
};
const voidPermission: AcAccessoryCard = {
  id: "rooftop-void",
  name: "Void Permission",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "You may play banished cards with Banished triggers.",
      allowVoidReplay: true,
    },
  ],
};
const banish: AcActionCard = {
  ...resource,
  id: "rooftop-banish",
  name: "Banish",
  effects: [
    {
      type: "banish",
      target: { type: "card", controller: "friendly", zones: ["oblivion"], chosen: true },
    },
  ],
};
const remove: AcActionCard = {
  ...resource,
  id: "rooftop-remove",
  name: "Remove",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"], chosen: true },
    },
  ],
};
function game(card: AcClashCard = body, count = 2, fromHand = false, opposingTower = false) {
  return Spec.fromFixture({
    definitions: [resource, body, card, voidPermission, banish, remove],
    playerOne: {
      clashground: opposingTower ? [] : [tower],
      hand: fromHand ? [card, banish, remove] : [banish, remove],
      oblivion: fromHand ? [] : [card],
      resource: Array.from({ length: count }, () => resource),
      accessory: [voidPermission],
    },
    playerTwo: { clashground: opposingTower ? [tower] : [] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function spent(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource" && !c.ready,
  ).length;
}
it("Rooftop Tower removes one blue pip and one total resource from an Oblivion play", () => {
  const g = game();
  const card = g.playerOne.playFromOblivion(body);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(spent(g)).toBe(2);
});
it("Rooftop Tower does not discount a hand play", () => {
  const g = game(body, 2, true),
    before = structuredClone(g.state);
  expect(g.playerOne.playFail(body)).toBeTruthy();
  expect(g.state).toEqual(before);
  const enough = game(body, 3, true);
  enough.playerOne.playAndResolve(body);
  expect(spent(enough)).toBe(3);
});
it("An opposing Rooftop Tower does not discount this player's replay", () => {
  const g = game(body, 2, false, true),
    before = structuredClone(g.state);
  expect(g.playerOne.playFromOblivionFail(body)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("A blue discount does not reduce a card without a blue pip", () => {
  const red: AcClashCard = { ...body, id: "rooftop-red", cost: { total: 3, pips: { red: 1 } } };
  const g = game(red),
    before = structuredClone(g.state);
  expect(g.playerOne.playFromOblivionFail(red)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Rooftop Tower cannot remove the remaining blue pip requirement", () => {
  const redResource: AcActionCard = { ...resource, colors: ["red"] };
  const g = Spec.fromFixture({
    definitions: [body, redResource],
    playerOne: {
      clashground: [tower],
      oblivion: [body],
      resource: [redResource, redResource],
    },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFromOblivionFail(body)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Rooftop Tower discounts a permitted banished-card play", () => {
  const g = game();
  g.playerOne.playAndResolve(banish, g.playerOne.at(body, "oblivion"));
  const card = g.playerOne.at(body, "banished");
  g.run({ type: "playCard", playerId: "player-one", cardId: card.instanceId });
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(spent(g)).toBe(2);
});
it("Removing Rooftop Tower removes its replay discount", () => {
  const g = game();
  g.playerOne.playAndResolve(remove, g.playerOne.at(tower, "clashground"));
  const before = structuredClone(g.state);
  expect(g.playerOne.playFromOblivionFail(body)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Rooftop Tower's replay discount survives a saved-state copy", () => {
  const g = game(),
    copy = Spec.fromState(structuredClone(g.state));
  for (const current of [g, copy]) {
    current.playerOne.playFromOblivion(body);
    settle(current);
  }
  expect(copy.state).toEqual(g.state);
});
it("Rooftop Tower discounts only the available blue pip, without reducing below zero", () => {
  const cheap: AcClashCard = {
    ...body,
    id: "rooftop-cheap",
    cost: { total: 1, pips: { blue: 1 } },
  };
  const g = game(cheap, 0);
  const card = g.playerOne.playFromOblivion(cheap);
  settle(g);
  expect(g.zone(card)).toBe("clash");
  expect(spent(g)).toBe(0);
});

it("Rooftop Tower does not discount an Ambush activation", () => {
  const ambusher: AcClashCard = {
    ...body,
    id: "rooftop-ambusher",
    keywords: ["ambush"],
    counterTags: ["counter-play"],
  };
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [ambusher, resource],
    playerOne: {
      clashground: [tower],
      accessory: [{ card: ambusher, faceDown: true, setOnTurn: 0 }],
      resource: [resource, resource],
    },
    playerTwo: { hand: [resource] },
  });
  g.playerTwo.play(resource);
  const before = structuredClone(g.state);
  expect(g.playerOne.respondFail(ambusher)).toBeTruthy();
  expect(g.state).toEqual(before);
});
