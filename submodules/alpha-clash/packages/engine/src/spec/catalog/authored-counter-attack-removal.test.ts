import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const grasp = getCard("ac-ac4-059"),
  obliteration = getCard("ac-ac4-145");
const hero: AcContenderCard = {
  id: "removal-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "removal-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const resource: AcActionCard = {
  id: "removal-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red", "green"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...resource, id: "removal-white", colors: ["white"] };
const relic: AcAccessoryCard = {
  id: "removal-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 1 },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "removal-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "removal-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const expensive: AcAccessoryCard = {
  ...relic,
  id: "removal-expensive",
  name: "Expensive Relic",
  cost: { total: 2 },
};
const ground: AcClashgroundCard = {
  id: "removal-ground",
  name: "Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 8 },
};
const cancel: AcActionCard = {
  ...resource,
  id: "removal-cancel",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...cancel,
  id: "removal-bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["accessory", "clash", "clashground"], chosen: true },
    },
  ],
};
function fixture(
  card = grasp,
  color = resource,
  resources = 2,
  attack = true,
  targetRelic: AcAccessoryCard = relic,
) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      targetRelic,
      body,
      resource,
      white,
      relic,
      weapon,
      contenderWeapon,
      expensive,
      ground,
      cancel,
      bounce,
    ],
    playerOne: {
      contender: hero,
      clash: [body],
      accessory: [targetRelic, weapon, contenderWeapon],
      clashground: [ground],
      hand: [cancel, bounce, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [relic, expensive],
      hand: [card],
      resource: Array.from({ length: resources }, () => color),
    },
  });
  if (attack) g.playerOne.attack(body, g.playerTwo.contender());
  return g;
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
  ).length;
}
it.each(["friendly", "opposing"])(
  "Grasp of Power sends a %s one-cost Accessory to Oblivion",
  (scope) => {
    const g = fixture();
    const target = (scope === "friendly" ? g.playerTwo : g.playerOne).at(relic, "accessory");
    g.playerTwo.respond(grasp, target);
    settle(g);
    expect(g.zone(target)).toBe("oblivion");
    expect(ready(g)).toBe(1);
    expect(g.playerTwo.at(grasp, "oblivion").zone).toBe("oblivion");
  },
);
it.each([weapon, contenderWeapon])("Grasp of Power can send an attached $name", (card) => {
  const g = fixture(grasp, resource, 2, false);
  const target = g.playerOne.at(card, "accessory");
  g.playerOne.attach(
    target,
    card.subtype === "contender-weapon" ? g.playerOne.contender() : g.playerOne.at(body, "clash"),
  );
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(grasp, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.state.cards[target.instanceId].attachedTo).toBeUndefined();
});
it.each([expensive, body, ground])("Grasp of Power rejects $name before payment", (card) => {
  const g = fixture();
  const target = g.playerOne.instances(card)[0] ?? g.playerTwo.instances(card)[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(grasp, "hand").instanceId,
      targetId: target.instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Grasp of Power requires a declared target", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(grasp, "hand").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Obliteration sends a Clashground regardless of its initial cost", () => {
  const g = fixture(obliteration);
  const target = g.playerOne.at(ground, "clashground");
  g.playerTwo.respond(obliteration, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(ready(g)).toBe(0);
});
it.each([relic, body])("Obliteration rejects $name without payment", (card) => {
  const g = fixture(obliteration);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(obliteration, "hand").instanceId,
      targetId: g.playerOne.instances(card)[0].instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([grasp, obliteration])("$name cannot be played outside the Counter Step", (card) => {
  const g = fixture(card, resource, 2, false);
  const before = structuredClone(g.state);
  expect(
    g.playerTwo.playFail(
      card,
      card === grasp ? g.playerOne.at(relic, "accessory") : g.playerOne.at(ground, "clashground"),
    ),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([grasp, obliteration])("$name rejects the wrong colored payment", (card) => {
  const g = fixture(card, white);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(card, "hand").instanceId,
      targetId: (card === grasp
        ? g.playerOne.at(relic, "accessory")
        : g.playerOne.at(ground, "clashground")
      ).instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([grasp, obliteration])("$name retains its target through saved Standby state", (card) => {
  const g = fixture(card);
  const target =
    card === grasp ? g.playerOne.at(relic, "accessory") : g.playerOne.at(ground, "clashground");
  g.playerTwo.respond(card, target);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.state.cards[target.instanceId].zone).toBe("oblivion");
  expect(g.zone(target)).not.toBe("oblivion");
});
it.each([grasp, obliteration])(
  "negating $name keeps payment and leaves its target in play",
  (card) => {
    const g = fixture(card);
    const target =
      card === grasp ? g.playerOne.at(relic, "accessory") : g.playerOne.at(ground, "clashground");
    const zone = g.zone(target);
    g.playerTwo.respond(card, target);
    g.playerOne.respond(cancel);
    settle(g);
    expect(g.zone(target)).toBe(zone);
    expect(ready(g)).toBe(card === grasp ? 1 : 0);
    expect(g.playerTwo.at(card, "oblivion").zone).toBe("oblivion");
  },
);
it.each([grasp, obliteration])(
  "$name cannot send its target after it leaves the selected zone",
  (card) => {
    const g = fixture(card);
    const target =
      card === grasp ? g.playerOne.at(relic, "accessory") : g.playerOne.at(ground, "clashground");
    g.playerTwo.respond(card, target);
    g.playerOne.respond(bounce, target);
    settle(g);
    expect(g.zone(target)).toBe("hand");
    expect(ready(g)).toBe(card === grasp ? 1 : 0);
  },
);

it("Grasp of Power accepts a zero-cost Accessory", () => {
  const free: AcAccessoryCard = { ...relic, id: "removal-free", cost: { total: 0 } };
  const g = fixture(grasp, resource, 2, true, free);
  const target = g.playerOne.at(free, "accessory");
  g.playerTwo.respond(grasp, target);
  settle(g);
  expect(g.zone(target)).toBe("oblivion");
});
it("Grasp of Power respects opposing Accessory Safeguard", () => {
  const protectedRelic: AcAccessoryCard = {
    ...relic,
    id: "removal-safeguard",
    keywords: ["safeguard"],
  };
  const g = fixture(grasp, resource, 2, true, protectedRelic);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(grasp, "hand").instanceId,
      targetId: g.playerOne.at(protectedRelic, "accessory").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([grasp, obliteration])("$name cannot respond to an ordinary card play", (card) => {
  const g = fixture(card, resource, 2, false);
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(card, "hand").instanceId,
      targetId: (card === grasp
        ? g.playerOne.at(relic, "accessory")
        : g.playerOne.at(ground, "clashground")
      ).instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Obliteration rejects an insufficient total resource payment", () => {
  const g = fixture(obliteration, resource, 1);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(obliteration, "hand").instanceId,
      targetId: g.playerOne.at(ground, "clashground").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
