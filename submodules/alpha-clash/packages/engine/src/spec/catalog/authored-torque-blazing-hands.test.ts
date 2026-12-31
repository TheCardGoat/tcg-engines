import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const torque = getCard("ac-ac3-125"),
  hands = getCard("ac-ac3-133");
const body: AcClashCard = {
  id: "hands-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "hands-other", name: "Other" };
const attacker: AcClashCard = { ...body, id: "hands-attacker", name: "Attacker", defense: 2 };
const flare: AcContenderCard = {
  id: "hands-flare",
  name: "Flare, Test",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 0,
  defense: 0,
};
const hero: AcContenderCard = { ...flare, id: "hands-hero", name: "Hero", attack: 3 };
const resource: AcActionCard = {
  id: "hands-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const poke: AcActionCard = {
  ...resource,
  id: "hands-poke",
  name: "Poke",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contenderOrClash", chosen: true },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
const hit: AcActionCard = {
  ...poke,
  id: "hands-hit",
  name: "Hit",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contenderOrClash", chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const all: AcActionCard = {
  ...poke,
  id: "hands-all",
  name: "All",
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
        nameIncludes: "Body",
      },
      amount: 1,
      damageType: "non-clash",
    },
    {
      type: "dealDamage",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
        nameIncludes: "Other",
      },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
const shield: AcActionCard = {
  ...resource,
  id: "hands-shield",
  name: "Shield",
  effects: [
    {
      type: "grantProtection",
      target: { type: "contenderOrClash", chosen: true },
      damageType: "any",
      duration: "endOfTurn",
    },
  ],
};
function torqueGame(activePlayer?: "player-one" | "player-two", defense = 0) {
  const guarded: AcContenderCard = { ...flare, id: "hands-guarded-flare", defense };
  return Spec.fromFixture({
    activePlayer,
    definitions: [body, other, flare, hero, resource, poke, hit, all, shield],
    playerOne: {
      contender: guarded,
      clash: [torque, body, other],
      hand: [poke, poke, hit, all, shield],
      deck: [resource],
    },
    playerTwo: { contender: hero, clash: [body], hand: [poke], deck: [resource] },
  });
}
it.each(["clash", "contender"] as const)(
  "Torque gains one attack for friendly non-clash damage to a %s",
  (kind) => {
    const game = torqueGame();
    const target = kind === "clash" ? game.playerOne.at(body, "clash") : game.playerOne.contender();
    game.playerOne.playAndResolve(poke, target);
    game.resolveTriggerOrder();
    expect(game.playerOne.atk(torque)).toBe(2);
    expect(game.playerOne.dfn(torque)).toBe(1);
    game.playerOne.endTurn();
    expect(game.playerOne.atk(torque)).toBe(1);
  },
);
it("Three damage points in one event give Torque only one attack", () => {
  const game = torqueGame();
  game.playerOne.playAndResolve(hit, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(torque)).toBe(2);
});
it("Two damaged friendly Clash cards give Torque two attack bonuses", () => {
  const game = torqueGame();
  game.playerOne.playAndResolve(all);
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(torque)).toBe(3);
});
it("Torque observes friendly damage caused by an opposing effect", () => {
  const game = torqueGame("player-two");
  game.playerTwo.playAndResolve(poke, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(torque)).toBe(2);
});
it("Torque ignores damage to opposing cards", () => {
  const game = torqueGame();
  game.playerOne.playAndResolve(poke, game.playerTwo.at(body, "clash"));
  game.resolveTriggerOrder();
  game.playerOne.playAndResolve(hit, game.playerTwo.contender());
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(torque)).toBe(1);
});
it("Protection preventing damage grants Torque no attack", () => {
  const game = torqueGame();
  game.playerOne.playAndResolve(shield, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  game.playerOne.playAndResolve(poke, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(torque)).toBe(1);
});
it("Contender defense preventing all damage grants Torque no attack", () => {
  const game = torqueGame(undefined, 1);
  game.playerOne.playAndResolve(poke, game.playerOne.contender());
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(torque)).toBe(1);
});
it("Clash damage to a friendly Contender grants Torque no attack", () => {
  const game = torqueGame("player-two");
  game.playerTwo.attack(body, game.playerOne.contender());
  game.clashToDamage();
  expect(game.playerOne.atk(torque)).toBe(1);
});
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function choose(game: Spec, id: string) {
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).toEqual([id]);
  answer(game, id);
}
function handsGame(useContender = false, engaged = false, attached = true) {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [attacker, other, flare, hero, resource, poke],
    playerOne: { contender: hero, clash: [attacker, other], deck: [resource] },
    playerTwo: {
      contender: flare,
      accessory: [{ card: hands, ready: !engaged }],
      resource: [resource],
      hand: [poke],
      deck: [resource],
    },
  });
  if (attached) game.playerTwo.attach(hands, game.playerTwo.contender());
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(
    useContender ? game.playerOne.contender() : game.playerOne.at(attacker, "clash"),
    game.playerTwo.contender(),
  );
  game.clashToDamage();
  return game;
}
it("Blazing Hands engages to defeat the attacking Clash with two non-clash damage", () => {
  const game = handsGame();
  answer(game, "yes");
  expect(game.playerTwo.at(hands, "accessory").ready).toBe(false);
  choose(game, game.playerOne.at(attacker, "clash").instanceId);
  expect(game.playerOne.at(attacker, "oblivion").zone).toBe("oblivion");
});
it("Blazing Hands can deal two damage to an attacking Contender", () => {
  const game = handsGame(true);
  const health = game.playerOne.health();
  answer(game, "yes");
  choose(game, game.playerOne.contender().instanceId);
  expect(game.playerOne.health()).toBe(health - 2);
});
it("Blazing Hands' engage payment may be declined", () => {
  const game = handsGame();
  answer(game, "no");
  expect(game.playerTwo.at(hands, "accessory").ready).toBe(true);
  expect(game.playerOne.at(attacker, "clash").zone).toBe("clash");
});
it("An already engaged Blazing Hands cannot pay its engage cost", () => {
  const game = handsGame(false, true);
  // 605.2b: an impossible engage payment is not offered.
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(attacker, "clash").zone).toBe("clash");
});
it("Unattached Blazing Hands ignores damage to its controller's Contender", () => {
  expect(handsGame(false, false, false).state.pendingChoices).toHaveLength(0);
});
it("Blazing Hands ignores non-clash damage to its attached Contender", () => {
  const game = Spec.fromFixture({
    definitions: [flare, resource, poke],
    playerOne: { contender: flare, accessory: [hands], resource: [resource], hand: [poke] },
  });
  game.playerOne.attach(hands, game.playerOne.contender());
  game.playerOne.playAndResolve(poke, game.playerOne.contender());
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Blazing Hands refuses attachment to an unrelated Contender", () => {
  const game = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: { contender: hero, accessory: [hands], resource: [resource] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(hands, game.playerOne.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("A copied Blazing Hands target choice keeps the paid engage state", () => {
  const game = handsGame(true);
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  for (const current of [game, copy]) choose(current, current.playerOne.contender().instanceId);
  expect(copy.state).toEqual(game.state);
});
it("Separate damage events on the same friendly Clash each give Torque an attack bonus", () => {
  const game = torqueGame();
  game.playerOne.playAndResolve(poke, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  game.playerOne.playAndResolve(poke, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(torque)).toBe(3);
});
it("Blazing Hands does not trigger when its host's defense prevents all clash damage", () => {
  const defended: AcContenderCard = { ...flare, id: "hands-defended-flare", defense: 3 };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [attacker, defended, resource],
    playerOne: { clash: [attacker], deck: [resource] },
    playerTwo: { contender: defended, accessory: [hands], resource: [resource], deck: [resource] },
  });
  game.playerTwo.attach(hands, game.playerTwo.contender());
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(30);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.at(hands, "accessory").ready).toBe(true);
});
