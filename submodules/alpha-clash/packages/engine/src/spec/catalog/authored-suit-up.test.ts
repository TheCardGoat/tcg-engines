import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
  AcTarget,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const suit = getCard("ac-ac3-027");
const hero: AcContenderCard = {
  id: "suit-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "suit-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const drawn: AcActionCard = { ...resource, id: "suit-drawn", name: "Drawn" };
const weapon: AcAccessoryCard = {
  id: "suit-weapon",
  name: "Hand Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["green"],
  cost: { total: 9 },
  attachCost: { green: 9 },
};
const oldWeapon: AcAccessoryCard = { ...weapon, id: "suit-old-weapon", name: "Existing Weapon" };
const cw: AcAccessoryCard = {
  ...weapon,
  id: "suit-cw",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const relic: AcAccessoryCard = {
  id: "suit-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const hunter: AcClashCard = {
  id: "suit-hunter",
  name: "Hunter",
  cardType: "clash",
  colors: [],
  affiliation: "alpha-hunter",
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const second: AcClashCard = { ...hunter, id: "suit-second", name: "Second Hunter" };
const other: AcClashCard = { ...hunter, id: "suit-other", name: "Other", affiliation: "harbinger" };
const negate: AcActionCard = {
  ...resource,
  id: "suit-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const block: AcActionCard = {
  ...negate,
  id: "suit-block",
  name: "Block Attachment",
  effects: [
    {
      type: "preventAttachment",
      target: {
        type: "card",
        zones: ["accessory"],
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        chosen: true,
      },
      hostTypes: ["clash"],
      duration: "endOfTurn",
    },
  ],
};
function game(
  hand: readonly AcAccessoryCard[] = [weapon, cw, relic],
  accessories: readonly AcAccessoryCard[] = [oldWeapon],
  hosts: readonly AcClashCard[] = [hunter, second, other],
  deck = [drawn, resource],
  resources = 3,
) {
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [
      hero,
      resource,
      drawn,
      weapon,
      oldWeapon,
      cw,
      relic,
      hunter,
      second,
      other,
      negate,
      block,
      ...hand,
      ...accessories,
      ...hosts,
    ],
    playerOne: {
      contender: hero,
      hand: [suit, ...hand],
      accessory: accessories,
      clash: hosts,
      deck,
      resource: Array.from({ length: resources }, () => resource),
    },
    playerTwo: {
      contender: hero,
      hand: [negate, block, weapon],
      accessory: [weapon],
      clash: [hunter],
    },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function choose(g: Spec, label: string) {
  g.resolveTriggerOrder();
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing modal");
  const option = choice.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  g.resolveTriggerOrder();
}
function play(g: Spec) {
  g.playerOne.play(suit);
  settle(g);
}
function options(g: Spec) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing modal");
  return choice.options.map((o) => o.label);
}
function pair(w = weapon, h = hunter) {
  return `${w.name} to ${h.name}`;
}

it("Suit Up puts one Weapon into play, attaches it free, then draws", () => {
  const g = game();
  play(g);
  choose(g, weapon.name);
  expect(g.playerOne.at(weapon, "accessory")).toMatchObject({ ready: true, faceDown: false });
  expect(g.playerOne.at(drawn, "deck")).toBeDefined();
  expect(options(g)).toEqual([
    pair(oldWeapon, hunter),
    pair(oldWeapon, second),
    pair(weapon, hunter),
    pair(weapon, second),
    "Do not attach",
  ]);
  choose(g, pair());
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(
    g.playerOne.at(hunter, "clash").instanceId,
  );
  expect(g.playerOne.at(cw, "hand")).toBeDefined();
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
  expect(g.playerOne.at(suit, "oblivion")).toBeDefined();
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.zone === "resource" && c.controller === "player-one" && c.ready,
    ),
  ).toHaveLength(0);
  expect(g.state.moveLog.filter((e) => e.type === "effect.attach")).toHaveLength(1);
});
it("Declining the hand put still permits attaching an existing Weapon", () => {
  const g = game();
  play(g);
  choose(g, "Done");
  choose(g, pair(oldWeapon));
  expect(g.playerOne.at(weapon, "hand")).toBeDefined();
  expect(g.playerOne.at(oldWeapon, "clash").attachedTo).toBe(
    g.playerOne.at(hunter, "clash").instanceId,
  );
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("The free attachment may use a different Weapon from the one put into play", () => {
  const g = game();
  play(g);
  choose(g, weapon.name);
  choose(g, pair(oldWeapon));
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(g.playerOne.at(oldWeapon, "clash")).toBeDefined();
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("Declining both optional steps still draws exactly one card", () => {
  const g = game();
  play(g);
  choose(g, "Done");
  choose(g, "Do not attach");
  expect(g.playerOne.handCount()).toBe(4);
  expect(g.playerOne.at(weapon, "hand")).toBeDefined();
  expect(g.playerOne.at(oldWeapon, "accessory").attachedTo).toBeUndefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
it("The hand selection offers only friendly Weapons and at most one", () => {
  const g = game();
  play(g);
  expect(options(g)).toEqual([weapon.name, cw.name, "Done"]);
  choose(g, weapon.name);
  expect(options(g)).not.toContain(cw.name);
  choose(g, "Do not attach");
  expect(g.playerOne.at(cw, "hand")).toBeDefined();
});
it("A Contender Weapon can be put into the Accessory Zone but cannot attach to a Clash host", () => {
  const g = game([cw], []);
  play(g);
  choose(g, cw.name);
  expect(g.playerOne.at(cw, "accessory").attachedTo).toBeUndefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("No hand Weapon or legal attachment still resolves the final draw", () => {
  const g = game([relic], [], [other]);
  g.playerOne.playAndResolve(suit);
  g.resolveTriggerOrder();
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Occupied hosts do not offer an attachment and the put and draw still work", () => {
  const freeOld: AcAccessoryCard = { ...oldWeapon, attachCost: {} };
  const g = game([weapon], [freeOld], [hunter]);
  g.playerOne.attach(oldWeapon, g.playerOne.at(hunter, "clash"));
  play(g);
  choose(g, weapon.name);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(weapon, "accessory")).toBeDefined();
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("The Weapon's own printed host restriction excludes incompatible Alpha Hunters", () => {
  const restrictedHost: AcTarget = {
    type: "card",
    zones: ["clash"],
    cardTypes: ["clash"],
    controller: "friendly",
    nameIncludes: "Second",
    chosen: true,
  };
  const restricted: AcAccessoryCard = {
    ...oldWeapon,
    attachRestriction: {
      text: "This Weapon can only be attached to Second Hunter.",
      host: restrictedHost,
    },
  };
  const g = game([], [restricted]);
  play(g);
  expect(options(g)).toEqual([pair(oldWeapon, second), "Do not attach"]);
  choose(g, pair(oldWeapon, second));
  expect(g.playerOne.at(oldWeapon, "clash").attachedTo).toBe(
    g.playerOne.at(second, "clash").instanceId,
  );
});
it("A response can prohibit attachment without preventing Suit Up's draw", () => {
  const g = game([], [oldWeapon], [hunter]);
  g.playerOne.play(suit);
  g.playerTwo.respond(block, g.playerOne.at(oldWeapon, "accessory"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(oldWeapon, "accessory").attachedTo).toBeUndefined();
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
});
it("The existing Weapon may be engaged and becomes ready when attached", () => {
  const g = Spec.fromFixture({
    definitions: [hero, resource, drawn, oldWeapon, hunter],
    playerOne: {
      contender: hero,
      hand: [suit],
      accessory: [{ card: oldWeapon, ready: false }],
      clash: [hunter],
      resource: [resource, resource, resource],
      deck: [drawn],
    },
  });
  play(g);
  choose(g, pair(oldWeapon));
  expect(g.playerOne.at(oldWeapon, "clash").ready).toBe(true);
});
it("The Weapon put into play fires Enter and Attach triggers as well as Suit Up's final draw", () => {
  const triggered: AcAccessoryCard = {
    ...weapon,
    abilities: [
      {
        kind: "triggered",
        text: "Enter: gain two health.",
        trigger: { event: "enterPlay" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
      },
      {
        kind: "triggered",
        text: "Attach: draw one.",
        trigger: { event: "attached" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, resource, drawn, triggered, hunter],
    playerOne: {
      contender: hero,
      health: 20,
      hand: [suit, triggered],
      clash: [hunter],
      resource: [resource, resource, resource],
      deck: [drawn, resource],
    },
  });
  play(g);
  choose(g, weapon.name);
  choose(g, pair());
  expect(g.playerOne.health()).toBe(22);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
  expect(g.playerOne.at(resource, "hand")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.state.phase.name).not.toBe("complete");
});
it("A host with a printed two-Weapon limit can receive the second attachment", () => {
  const multi: AcClashCard = {
    ...hunter,
    abilities: [
      { kind: "static", text: "This card can have two Weapons attached.", clashWeaponLimit: 2 },
    ],
  };
  const freeOld: AcAccessoryCard = { ...oldWeapon, attachCost: {} };
  const g = game([weapon], [freeOld], [multi]);
  g.playerOne.attach(oldWeapon, g.playerOne.at(hunter, "clash"));
  play(g);
  choose(g, weapon.name);
  choose(g, pair());
  const hostId = g.playerOne.at(hunter, "clash").instanceId;
  expect(Object.values(g.state.cards).filter((c) => c.attachedTo === hostId)).toHaveLength(2);
});
it("Negating Suit Up performs neither optional step and does not draw", () => {
  const g = game();
  const beforeHand = g.playerOne.handCount();
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(suit);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.handCount()).toBe(beforeHand - 1);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.playerOne.at(weapon, "hand")).toBeDefined();
  expect(g.playerOne.at(oldWeapon, "accessory").attachedTo).toBeUndefined();
});
it("The put and attachment choices preserve the final draw through a saved copy", () => {
  const g = game();
  play(g);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, weapon.name);
  const attachedCopy = Spec.fromState(structuredClone(copy.state));
  choose(attachedCopy, pair());
  expect(attachedCopy.playerOne.at(drawn, "hand")).toBeDefined();
  expect(attachedCopy.playerOne.at(weapon, "clash")).toBeDefined();
  expect(copy.playerOne.at(weapon, "accessory")).toBeDefined();
  expect(g.playerOne.at(weapon, "hand")).toBeDefined();
});
it("Wrong-player and invalid attachment answers reject without mutation", () => {
  const g = game([], [oldWeapon]);
  play(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing attachment choice");
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: choice.id,
    optionId: choice.options[0].id,
  });
  expect(g.state).toEqual(before);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: choice.id,
    optionId: "invalid",
  });
  expect(g.state).toEqual(before);
});
it("The final draw loses with an empty deck even when both optional instructions do nothing", () => {
  const g = game([], [], [], []);
  g.playerOne.playAndResolve(suit);
  g.resolveTriggerOrder();
  expect(g.state.phase).toEqual({ name: "complete", winner: "player-two", reason: "decked" });
});
it.each(["cost", "opponent", "clash"])("Suit Up rejects %s play without mutation", (invalid) => {
  const g = game(undefined, undefined, undefined, undefined, invalid === "cost" ? 2 : 3);
  if (invalid === "clash") g.playerOne.attack(hunter, g.playerTwo.contender());
  const before = structuredClone(g.state);
  if (invalid === "opponent") g.playerTwo.playFail(g.playerOne.at(suit, "hand"));
  else g.playerOne.playFail(suit);
  expect(g.state).toEqual(before);
});
