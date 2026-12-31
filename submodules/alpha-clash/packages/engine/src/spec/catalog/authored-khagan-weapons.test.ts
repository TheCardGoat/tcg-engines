import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { hasKeyword } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const armored = getCard("ac-ac4-039"),
  smashing = getCard("ac-ac4-041"),
  scourge = getCard("ac-ac4-043");
const hero: AcContenderCard = {
  id: "khagan-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
  abilities: [{ kind: "static", text: "Three Contender Weapons", contenderWeaponLimit: 3 }],
};
const ally: AcClashCard = {
  id: "khagan-ally",
  name: "Khagan, Ally",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 5,
};
const outsider: AcClashCard = { ...ally, id: "khagan-outsider", name: "Outsider" };
const resource: AcActionCard = {
  id: "khagan-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "red", "white"],
  cost: { total: 0 },
  effects: [],
};
const weapon: AcAccessoryCard = {
  id: "khagan-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "contender-weapon",
  colors: ["green"],
  cost: { total: 2, pips: { green: 2 } },
  attachCost: { green: 1 },
};
const normal: AcAccessoryCard = {
  ...weapon,
  id: "khagan-normal",
  name: "Normal",
  subtype: "weapon",
};
const red: AcAccessoryCard = {
  ...weapon,
  id: "khagan-red",
  name: "Red",
  colors: ["red"],
  cost: { total: 2, pips: { red: 2 } },
  attachCost: { green: 1 },
};
const negate: AcActionCard = {
  ...resource,
  id: "khagan-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const remove: AcActionCard = {
  ...resource,
  id: "khagan-remove",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash", "accessory"], chosen: true },
    },
  ],
};
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function spent(g: Spec, side = "player-one") {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === side && c.zone === "resource" && !c.ready,
  ).length;
}
function costGame(count = 3, sources = 1) {
  return Spec.fromFixture({
    definitions: [hero, ally, resource, weapon, red, normal, negate],
    playerOne: {
      contender: hero,
      clash: Array(sources).fill(armored),
      hand: [weapon, weapon, red, normal, resource],
      resource: Array(count).fill(resource),
    },
    playerTwo: { contender: hero, hand: [negate, weapon], resource: Array(2).fill(resource) },
  });
}
it("Armored Assailant discounts only the first Contender Weapon declaration", () => {
  const g = costGame();
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(1);
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(3);
});
it("A first Weapon without green pips still consumes the first-play allowance", () => {
  const g = costGame(4);
  g.playerOne.playAndResolve(red);
  expect(spent(g)).toBe(2);
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(4);
});
it("A normal Weapon or Action does not consume the first Contender Weapon allowance", () => {
  const g = costGame(3);
  g.playerOne.playAndResolve(resource);
  g.playerOne.playAndResolve(normal);
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(3);
});
it("A negated first Contender Weapon still consumes Armored Assailant's allowance", () => {
  const g = costGame();
  const first = g.playerOne.play(weapon);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.zone(first)).toBe("oblivion");
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(3);
});
it("A late Armored Assailant does not reset the turn's first Contender Weapon", () => {
  const g = Spec.fromFixture({
    definitions: [weapon, resource],
    playerOne: { hand: [weapon, armored, weapon], resource: Array(6).fill(resource) },
  });
  g.playerOne.playAndResolve(weapon);
  g.playerOne.playAndResolve(armored);
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(6);
});
it("Multiple Armored Assailants stack their green reductions on the same first play", () => {
  const g = costGame(2, 2);
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(0);
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(2);
});
it("Armored Assailant does not discount an opponent's Contender Weapon", () => {
  const g = costGame();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.playAndResolve(weapon);
  expect(spent(g, "player-two")).toBe(2);
});
it("The first Contender Weapon allowance resets at the next turn", () => {
  const g = costGame();
  g.playerOne.playAndResolve(weapon);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.playAndResolve(weapon);
  expect(spent(g)).toBe(1);
});
it("Subtype play tracking survives a saved-state copy", () => {
  const g = costGame();
  g.playerOne.playAndResolve(weapon);
  const copy = Spec.fromState(structuredClone(g.state));
  for (const current of [g, copy]) current.playerOne.playAndResolve(weapon);
  expect(copy.state).toEqual(g.state);
});
function gateGame(n = 2, opposing = false) {
  return Spec.fromFixture({
    definitions: [hero, ally, outsider, weapon, normal, resource, remove],
    playerOne: {
      contender: hero,
      clash: [smashing, ally, outsider],
      accessory: opposing ? [] : Array(n).fill(weapon),
      hand: [remove],
      resource: Array(4).fill(resource),
    },
    playerTwo: { contender: hero, clash: [ally], accessory: opposing ? Array(n).fill(weapon) : [] },
  });
}
function breakthrough(g: Spec, card = smashing, side = "player-one") {
  return hasKeyword(
    g.state,
    g.asPlayer(side === "player-one" ? "player-one" : "player-two").at(card, "clash").instanceId,
    "breakthrough",
  );
}
it.each([0, 1, 2])("Smashing Through needs two controlled Contender Weapons: %s", (n) => {
  const g = gateGame(n);
  expect(breakthrough(g)).toBe(n >= 2);
  expect(breakthrough(g, ally)).toBe(false);
});
it("Opposing Contender Weapons do not enable Smashing Through", () => {
  const g = gateGame(2, true);
  expect(breakthrough(g)).toBe(false);
});
it("Two attached Contender Weapons grant Breakthrough only to friendly Khagan Clash cards", () => {
  const g = gateGame();
  const weapons = Object.values(g.state.cards).filter((c) => c.definitionId === weapon.id);
  g.playerOne.attach(weapons[0], g.playerOne.contender());
  expect(breakthrough(g, ally)).toBe(false);
  g.playerOne.attach(weapons[1], g.playerOne.contender());
  expect(breakthrough(g, ally)).toBe(true);
  expect(breakthrough(g, outsider)).toBe(false);
  expect(breakthrough(g, ally, "player-two")).toBe(false);
});
it("Detaching a Weapon removes the other-Khagan grant but preserves the source's two-Weapon grant", () => {
  const g = gateGame();
  const weapons = Object.values(g.state.cards).filter((c) => c.definitionId === weapon.id);
  for (const w of weapons) g.playerOne.attach(w, g.playerOne.contender());
  g.playerOne.detach(weapons[0]);
  expect(breakthrough(g, ally)).toBe(false);
  expect(breakthrough(g)).toBe(true);
});
it("Sending a Contender Weapon removes both two-Weapon grants", () => {
  const g = gateGame();
  const weapons = Object.values(g.state.cards).filter((c) => c.definitionId === weapon.id);
  for (const w of weapons) g.playerOne.attach(w, g.playerOne.contender());
  g.playerOne.playAndResolve(remove, weapons[0]);
  expect(breakthrough(g)).toBe(false);
  expect(breakthrough(g, ally)).toBe(false);
});
it("Removing Smashing Through removes its other-Khagan grant", () => {
  const g = gateGame();
  const weapons = Object.values(g.state.cards).filter((c) => c.definitionId === weapon.id);
  for (const w of weapons) g.playerOne.attach(w, g.playerOne.contender());
  g.playerOne.playAndResolve(remove, g.playerOne.at(smashing, "clash"));
  expect(breakthrough(g, ally)).toBe(false);
});
it("Normal Weapons do not count toward Smashing Through", () => {
  const g = Spec.fromFixture({
    definitions: [normal],
    playerOne: { clash: [smashing], accessory: [normal, normal] },
  });
  expect(breakthrough(g)).toBe(false);
});
it("Smashing Through's live attachment gate survives a saved-state copy", () => {
  const g = gateGame();
  const weapons = Object.values(g.state.cards).filter((c) => c.definitionId === weapon.id);
  for (const w of weapons) g.playerOne.attach(w, g.playerOne.contender());
  const copy = Spec.fromState(structuredClone(g.state));
  expect(breakthrough(copy, ally)).toBe(true);
  copy.playerOne.detach(copy.playerOne.at(weapon, "accessory"));
  expect(breakthrough(copy, ally)).toBe(false);
});
function attackGame(card: AcAccessoryCard = weapon, count = 0) {
  return Spec.fromFixture({
    definitions: [hero, card, weapon, normal, red, resource, remove],
    playerOne: {
      contender: hero,
      clash: [scourge],
      accessory: [card],
      hand: [remove],
      resource: Array(count).fill(resource),
    },
    playerTwo: { contender: hero, accessory: [weapon] },
  });
}
it("Voracious Scourge grants a green attach discount after declaring its attack", () => {
  const g = attackGame();
  expect(g.playerOne.attachFail(weapon, g.playerOne.contender())).toBeTruthy();
  g.playerOne.attack(scourge, g.playerTwo.contender());
  g.clashToDamage();
  g.playerOne.attach(weapon, g.playerOne.contender());
  expect(spent(g)).toBe(0);
});
it.each([normal, red])("Voracious Scourge does not discount $name", (card) => {
  const g = attackGame(card);
  g.playerOne.attack(scourge, g.playerTwo.contender());
  g.clashToDamage();
  expect(
    g.playerOne.attachFail(
      card,
      card.subtype === "weapon" ? g.playerOne.at(scourge, "clash") : g.playerOne.contender(),
    ),
  ).toBeTruthy();
});
it("Voracious Scourge's attach discount expires at turn end", () => {
  const g = attackGame();
  g.playerOne.attack(scourge, g.playerTwo.contender());
  g.clashToDamage();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  expect(g.playerOne.attachFail(weapon, g.playerOne.contender())).toBeTruthy();
});
it("Removing Voracious Scourge does not remove its already granted turn discount", () => {
  const g = attackGame();
  g.playerOne.attack(scourge, g.playerTwo.contender());
  g.clashToDamage();
  g.playerOne.playAndResolve(remove, g.playerOne.at(scourge, "clash"));
  g.playerOne.attach(weapon, g.playerOne.contender());
  expect(spent(g)).toBe(0);
});
it("Voracious Scourge's turn discount survives a saved-state copy", () => {
  const g = attackGame();
  g.playerOne.attack(scourge, g.playerTwo.contender());
  g.clashToDamage();
  const copy = Spec.fromState(structuredClone(g.state));
  copy.playerOne.attach(weapon, copy.playerOne.contender());
  expect(spent(copy)).toBe(0);
});

it("Smashing Through's gated Breakthrough deals excess clash damage to the Contender", () => {
  const blocker: AcClashCard = { ...outsider, id: "khagan-blocker", attack: 0, defense: 2 };
  const g = Spec.fromFixture({
    definitions: [hero, blocker, weapon],
    playerOne: { contender: hero, clash: [smashing], accessory: [weapon, weapon] },
    playerTwo: { contender: hero, clash: [blocker] },
  });
  g.playerOne.attack(smashing, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([blocker]);
  g.clashToDamage();
  expect(g.state.players["player-two"].health).toBe(28);
  expect(g.playerTwo.zone(blocker)).toBe("oblivion");
});
it("Separate Voracious Scourge attacks stack their green attach reductions", () => {
  const expensive: AcAccessoryCard = {
    ...weapon,
    id: "khagan-expensive-attach",
    attachCost: { green: 2 },
  };
  const g = Spec.fromFixture({
    definitions: [hero, expensive],
    playerOne: { contender: hero, clash: [scourge, scourge], accessory: [expensive] },
    playerTwo: { contender: hero },
  });
  const sources = Object.values(g.state.cards).filter((c) => c.definitionId === scourge.id);
  g.playerOne.attack(sources[0], g.playerTwo.contender());
  g.clashToDamage();
  expect(g.playerOne.attachFail(expensive, g.playerOne.contender())).toBeTruthy();
  g.playerOne.attack(sources[1], g.playerTwo.contender());
  g.clashToDamage();
  g.playerOne.attach(expensive, g.playerOne.contender());
  expect(spent(g)).toBe(0);
});
