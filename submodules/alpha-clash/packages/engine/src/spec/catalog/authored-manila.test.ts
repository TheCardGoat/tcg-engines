import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcAccessoryCard, AcActionCard, AcClashCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const manila = getCard("ac-ac4-035");
const weapon: AcAccessoryCard = {
  id: "manila-weapon",
  name: "Contender Weapon",
  cardType: "accessory",
  subtype: "contender-weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const normal: AcAccessoryCard = {
  ...weapon,
  id: "manila-normal",
  name: "Normal Weapon",
  subtype: "weapon",
};
const resource: AcActionCard = {
  id: "manila-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red", "white"],
  cost: { total: 0 },
  effects: [],
};
const selector = {
  type: "card",
  cardTypes: ["accessory"],
  zones: ["accessory", "clash"],
  chosen: true,
} as const;
function spell(id: string, effects: readonly AcEffect[]): AcActionCard {
  return { ...resource, id, name: id, effects };
}
const send = spell("manila-send", [{ type: "sendToOblivion", target: selector }]);
const banish = spell("manila-banish", [{ type: "banish", target: selector }]);
const disappear = spell("manila-disappear", [
  { type: "sendToOblivion", target: selector },
  {
    type: "sendToOblivion",
    target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"] },
  },
]);
const returnWeapon = spell("manila-return-weapon", [
  { type: "sendToOblivion", target: selector, bind: "sent" },
  { type: "returnToHand", target: { type: "bound", binding: "sent" } },
]);
const discard = spell("manila-discard", [{ type: "discard", controller: "friendly", amount: 1 }]);
function game() {
  return Spec.fromFixture({
    definitions: [weapon, normal, resource, send, banish, disappear, returnWeapon, discard],
    playerOne: {
      clashground: [manila],
      accessory: [weapon, weapon, normal],
      hand: [send, send, banish, disappear, returnWeapon],
      deck: [resource, resource],
    },
    playerTwo: { accessory: [weapon] },
  });
}
function settle(g: Spec) {
  g.resolveOblivionOrder();
  g.resolveTriggerOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveOblivionOrder();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
it("Manila sends itself as the optional cost and puts the sent Contender Weapon on top", () => {
  const g = game(),
    target = g.playerOne.at(weapon, "accessory");
  g.playerOne.playAndResolve(send, target);
  g.resolveTriggerOrder();
  expect(g.state.pendingChoices).toHaveLength(1);
  expect(g.playerOne.zone(manila)).toBe("clashground");
  answer(g, "yes");
  expect(g.playerOne.zone(manila)).toBe("oblivion");
  expect(g.zone(target)).toBe("deck");
  expect(g.state.deckOrder["player-one"][0]).toBe(target.instanceId);
  expect(g.state.moveLog.some((e) => e.type === "ability.cost.send")).toBe(true);
});
it("Declining Manila leaves the Clashground in play and the Weapon in Oblivion", () => {
  const g = game(),
    target = g.playerOne.at(weapon, "accessory");
  g.playerOne.playAndResolve(send, target);
  g.resolveTriggerOrder();
  answer(g, "no");
  expect(g.playerOne.zone(manila)).toBe("clashground");
  expect(g.zone(target)).toBe("oblivion");
});
it("Sending an opposing Contender Weapon does not trigger Manila", () => {
  const g = game();
  g.playerOne.playAndResolve(send, g.playerTwo.at(weapon, "accessory"));
  g.resolveTriggerOrder();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(manila)).toBe("clashground");
});
it("Sending a normal Weapon does not trigger Manila", () => {
  const g = game();
  g.playerOne.playAndResolve(send, g.playerOne.at(normal, "accessory"));
  g.resolveTriggerOrder();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Banishing a Contender Weapon does not trigger Manila", () => {
  const g = game();
  g.playerOne.playAndResolve(banish, g.playerOne.at(weapon, "accessory"));
  g.resolveTriggerOrder();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Discarding a Contender Weapon does not trigger Manila", () => {
  const g = Spec.fromFixture({
    definitions: [weapon, discard],
    playerOne: { clashground: [manila], hand: [discard, weapon] },
  });
  g.playerOne.playAndResolve(discard);
  g.resolveTriggerOrder();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(weapon)).toBe("oblivion");
});
it("Manila can recover an attached Contender Weapon", () => {
  const g = game(),
    target = g.playerOne.at(weapon, "accessory");
  g.playerOne.attach(target, g.playerOne.contender());
  g.playerOne.playAndResolve(send, target);
  g.resolveTriggerOrder();
  answer(g, "yes");
  expect(g.zone(target)).toBe("deck");
  expect(target.attachedTo).toBeUndefined();
});
it("Manila cannot pay its cost after it has left play", () => {
  const g = game(),
    target = g.playerOne.at(weapon, "accessory");
  g.playerOne.playAndResolve(disappear, target);
  g.resolveTriggerOrder();
  answer(g, "yes");
  expect(g.zone(target)).toBe("oblivion");
  expect(g.playerOne.zone(manila)).toBe("oblivion");
});
it("Manila does not move a Weapon that has already left Oblivion", () => {
  const g = game(),
    target = g.playerOne.at(weapon, "accessory");
  g.playerOne.playAndResolve(returnWeapon, target);
  g.resolveTriggerOrder();
  answer(g, "yes");
  expect(g.zone(target)).toBe("hand");
  expect(g.playerOne.zone(manila)).toBe("oblivion");
});
it("Manila's optional cost and event-card reference survive a saved-state copy", () => {
  const g = game(),
    target = g.playerOne.at(weapon, "accessory");
  g.playerOne.playAndResolve(send, target);
  g.resolveTriggerOrder();
  const copy = Spec.fromState(structuredClone(g.state));
  answer(g, "yes");
  answer(copy, "yes");
  expect(copy.state).toEqual(g.state);
});
it("One Manila can pay only one of two simultaneous Contender Weapon triggers", () => {
  const both = spell("manila-both", [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["contender-weapon"],
        zones: ["accessory"],
      },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [weapon, both, resource],
    playerOne: {
      clashground: [manila],
      accessory: [weapon, weapon],
      hand: [both],
      deck: [resource],
    },
  });
  g.playerOne.playAndResolve(both);
  g.resolveOblivionOrder();
  g.resolveTriggerOrder();
  answer(g, "yes");
  answer(g, "yes");
  expect(
    Object.values(g.state.cards).filter((c) => c.definitionId === weapon.id && c.zone === "deck"),
  ).toHaveLength(1);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.definitionId === weapon.id && c.zone === "oblivion",
    ),
  ).toHaveLength(1);
});
it("The activated send-self cost sends rather than defeats its Clash source", () => {
  const source: AcClashCard = {
    id: "manila-send-self",
    name: "Source",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 5,
    abilities: [
      {
        kind: "activated",
        text: "Send this to Oblivion to draw one",
        phase: "primary",
        cost: { kind: "sendSelf" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
      {
        kind: "triggered",
        text: "Defeat: draw two",
        trigger: { event: "defeated" },
        effects: [{ type: "draw", controller: "friendly", amount: 2 }],
      },
    ],
  };
  const g = Spec.fromFixture({
      definitions: [source, resource],
      playerOne: { clash: [source], deck: [resource, resource, resource] },
    }),
    before = g.playerOne.handCount();
  g.playerOne.activate(source);
  settle(g);
  expect(g.playerOne.zone(source)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(before + 1);
});

it("Manila watches the last controller of a borrowed Contender Weapon", () => {
  const borrow = spell("manila-borrow", [{ type: "takeControl", target: selector }]);
  const g = Spec.fromFixture({
    definitions: [weapon, borrow, send, resource],
    playerOne: { clashground: [manila], hand: [borrow, send], deck: [resource] },
    playerTwo: { accessory: [weapon], deck: [resource] },
  });
  const target = g.playerTwo.at(weapon, "accessory");
  g.playerOne.playAndResolve(borrow, target);
  g.resolveTriggerOrder();
  g.playerOne.playAndResolve(send, target);
  g.resolveTriggerOrder();
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  answer(g, "yes");
  expect(g.zone(target)).toBe("deck");
  expect(g.state.deckOrder["player-two"][0]).toBe(target.instanceId);
  expect(g.playerOne.zone(manila)).toBe("oblivion");
});
it("A leaves-play watcher still resolves when a later instruction removes it", () => {
  const body: AcClashCard = {
    id: "manila-leave-body",
    name: "Body",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 5,
  };
  const watcher: AcAccessoryCard = {
    id: "manila-leave-watcher",
    name: "Watcher",
    cardType: "accessory",
    subtype: "relic",
    colors: [],
    cost: { total: 0 },
    abilities: [
      {
        kind: "triggered",
        text: "When a friendly Clash leaves play, draw one",
        trigger: { event: "leavesPlay" },
        observer: { controller: "friendly", cardTypes: ["clash"] },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const action = spell("manila-leave-both", [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
    },
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        zones: ["accessory"],
        controller: "friendly",
      },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [body, watcher, action, resource],
    playerOne: { clash: [body], accessory: [watcher], hand: [action], deck: [resource, resource] },
  });
  g.playerOne.playAndResolve(action);
  g.resolveTriggerOrder();
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.zone(watcher)).toBe("oblivion");
});
