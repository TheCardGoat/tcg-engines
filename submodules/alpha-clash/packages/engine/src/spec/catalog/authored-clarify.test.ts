import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcAccessoryCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const clarify = getCard("ac-ac1-121");
const resource: AcActionCard = {
  id: "clarify-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const alpha: AcClashCard = {
  id: "clarify-alpha",
  name: "Alpha",
  cardType: "clash",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const haven: AcClashCard = {
  ...alpha,
  id: "clarify-haven",
  name: "Haven",
  affiliation: "harbinger",
};
const clarity: AcClashCard = { ...alpha, id: "clarify-clarity", name: "Clarity" };
const bounce: AcActionCard = {
  ...resource,
  id: "clarify-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const steal: AcActionCard = {
  ...resource,
  id: "clarify-quick",
  name: "Quick control",
  subtype: "quick",
  counterTags: ["counter-attack"],
  effects: [
    {
      type: "takeControl",
      target: { type: "card", zones: ["clash"], controller: "opponent", chosen: true },
      ready: true,
    },
  ],
};
const weapon: AcAccessoryCard = {
  id: "clarify-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
function setup(
  friendly: AcClashCard[] = [],
  count = 8,
  target: AcClashCard = alpha,
  white = count,
) {
  const colorless: AcActionCard = {
    ...resource,
    id: "clarify-colorless",
    name: "Colorless",
    colors: [],
  };
  return Spec.fromFixture({
    definitions: [resource, colorless, alpha, haven, clarity, target, bounce, steal, weapon],
    playerOne: {
      hand: [clarify, bounce],
      clash: friendly,
      resource: Array.from({ length: count }, (_, i) => (i < white ? resource : colorless)),
      deck: [resource, resource, resource],
    },
    playerTwo: {
      hand: [steal],
      clash: [{ card: target, ready: false, enteredPlayOnTurn: 1, clashDamage: 1 }],
      accessory: [weapon],
      deck: [resource, resource, resource],
    },
    turnNumber: 3,
  });
}
it("Clarify changes control and readies without resetting in-play state", () => {
  const game = setup();
  const target = game.playerTwo.at(alpha, "clash");
  const before = structuredClone(target);
  game.playerOne.playAndResolve(clarify, target);
  expect(target.controller).toBe(game.playerOne.playerId);
  expect(target.owner).toBe(game.playerTwo.playerId);
  expect(target.ready).toBe(true);
  expect(target.enteredPlayOnTurn).toBe(before.enteredPlayOnTurn);
  expect(target.clashDamage).toBe(before.clashDamage);
  game.playerOne.endTurn();
  expect(target.controller).toBe(game.playerOne.playerId);
});
it("A borrowed Alpha returns to its owner's hand and control when it leaves play", () => {
  const game = setup();
  const target = game.playerTwo.at(alpha, "clash");
  game.playerOne.playAndResolve(clarify, target);
  game.playerOne.playAndResolve(bounce, target);
  expect(target.zone).toBe("hand");
  expect(target.owner).toBe(game.playerTwo.playerId);
  expect(target.controller).toBe(game.playerTwo.playerId);
});
it("The Weapon stays attached under its original controller, then returns to the owner's Accessory Zone", () => {
  const game = setup();
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  const target = game.playerTwo.at(alpha, "clash");
  game.playerTwo.attach(weapon, target);
  const attached = game.playerTwo.at(weapon, "clash");
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.playAndResolve(clarify, target);
  expect(attached.attachedTo).toBe(target.instanceId);
  expect(attached.controller).toBe(game.playerTwo.playerId);
  expect(attached.owner).toBe(game.playerTwo.playerId);
  expect(attached.zone).toBe("clash");
  game.playerOne.playAndResolve(bounce, target);
  expect(attached.zone).toBe("accessory");
  expect(attached.attachedTo).toBeUndefined();
});
it("Haven and Clarity reduce WW, so six resources including one white can pay", () => {
  const game = setup([haven, clarity], 6, alpha, 1);
  game.playerOne.playAndResolve(clarify, game.playerTwo.at(alpha, "clash"));
  expect(game.playerOne.instances(alpha)).toHaveLength(1);
  expect(
    Object.values(game.state.cards).filter((c) => c.zone === "resource" && !c.ready),
  ).toHaveLength(6);
});
it.each([[[haven]], [[clarity]], [[]]])(
  "The discount requires both named Clash cards: %s",
  (friendly) => {
    const game = setup(friendly, 6);
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(clarify, game.playerTwo.at(alpha, "clash"))).toBeTruthy();
    expect(game.state).toEqual(before);
  },
);
it("The discount still requires one white resource", () => {
  const game = setup([haven, clarity], 6, alpha, 0);
  expect(game.playerOne.playFail(clarify, game.playerTwo.at(alpha, "clash"))).toBeTruthy();
});
it("Clarify cannot target an opposing Haven or a friendly Alpha", () => {
  const game = setup([alpha], 8, haven);
  for (const target of [game.playerTwo.at(haven, "clash"), game.playerOne.at(alpha, "clash")]) {
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(clarify, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("Changing control of an attacker removes it from the Clash", () => {
  const game = setup();
  game.playerOne.playAndResolve(clarify, game.playerTwo.at(alpha, "clash"));
  const target = game.playerOne.at(alpha, "clash");
  game.playerOne.attack(target, game.playerTwo.contender());
  game.playerTwo.respond(steal, target);
  for (let i = 0; i < 10 && game.state.responseWindow; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  expect(target.controller).toBe(game.playerTwo.playerId);
  expect(game.state.clash).toBeNull();
  expect(game.state.phase.name).toBe("primary");
});

it("A target that leaves during Counter–Play is not taken from its owner's hand", () => {
  const quickBounce: AcActionCard = {
    ...bounce,
    id: "clarify-response-bounce",
    name: "Response Bounce",
    subtype: "quick",
    counterTags: ["counter-play"],
  };
  const game = Spec.fromFixture({
    definitions: [alpha, resource, quickBounce],
    playerOne: { hand: [clarify], resource: Array.from({ length: 8 }, () => resource) },
    playerTwo: { hand: [quickBounce], clash: [alpha] },
  });
  const target = game.playerTwo.at(alpha, "clash");
  game.playerOne.play(clarify, target);
  game.playerTwo.respond(quickBounce, target);
  for (let i = 0; i < 10 && game.state.responseWindow; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  expect(target.zone).toBe("hand");
  expect(target.controller).toBe(game.playerTwo.playerId);
});

it("Taking control does not trigger an Enter ability", () => {
  const entered: AcClashCard = {
    ...alpha,
    id: "clarify-enter",
    name: "Enter Alpha",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: Draw a card.",
        trigger: { event: "enterPlay" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const game = setup([], 8, entered);
  const before = game.state.deckOrder[game.playerOne.playerId].length;
  game.playerOne.playAndResolve(clarify, game.playerTwo.at(entered, "clash"));
  expect(game.state.deckOrder[game.playerOne.playerId]).toHaveLength(before);
  expect(game.state.pendingChoices).toHaveLength(0);
});
