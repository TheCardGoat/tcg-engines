import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const focus = getCard("ac-ac3-081"),
  fortitude = getCard("ac-ac3-055");
const hero: AcContenderCard = {
  id: "counter-defense-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "counter-defense-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 10,
};
const other: AcClashCard = { ...body, id: "counter-defense-other", name: "Other" };
const weapon: AcAccessoryCard = {
  id: "counter-defense-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const resource: AcActionCard = {
  id: "counter-defense-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white", "green"],
  cost: { total: 0 },
  effects: [],
};
const damage: AcActionCard = {
  ...resource,
  id: "counter-defense-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 4,
      damageType: "non-clash",
    },
  ],
};
const ping: AcActionCard = {
  ...damage,
  id: "counter-defense-ping",
  name: "Ping",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
function game(card = focus) {
  return Spec.fromFixture({
    definitions: [hero, body, other, weapon, resource, damage, ping],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [resource, damage, damage, ping],
      resource: [resource, resource],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [body, other],
      accessory: [weapon],
      hand: [card],
      resource: [resource, resource],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function focusGame(attached: boolean) {
  const g = game();
  // Give the second player a Primary Phase to attach through a public command.
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  if (attached) g.playerTwo.attach(weapon, g.playerTwo.at(body, "clash"));
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(focus);
  settle(g);
  return g;
}
it.each([false, true])(
  "Enlightened Focus applies the replacement bonus with attached Weapon=%s",
  (attached) => {
    const g = focusGame(attached);
    expect(g.playerTwo.atk(body)).toBe(attached ? 6 : 5);
    expect(g.playerTwo.atk(other)).toBe(5);
    expect(g.playerTwo.dfn(body)).toBe(10);
    expect(g.playerOne.atk(body)).toBe(4);
    expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(0);
    g.clashToDamage();
    g.playerOne.endTurn();
    expect(g.playerTwo.atk(body)).toBe(4);
    expect(g.playerTwo.atk(other)).toBe(4);
  },
);
it("Enlightened Focus expires before a later turn's Weapon detachment", () => {
  const g = focusGame(true);
  g.clashToDamage();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  // The previous turn's bonus has expired before a later attachment operation.
  g.playerTwo.detach(weapon);
  expect(g.playerTwo.atk(body)).toBe(4);
});
it("a copied Enlightened Focus modifier still applies to the same Clash cards", () => {
  const original = focusGame(true),
    g = Spec.fromState(structuredClone(original.state));
  expect(g.playerTwo.atk(body)).toBe(6);
  g.clashToDamage();
  g.playerOne.endTurn();
  expect(g.playerTwo.atk(body)).toBe(4);
  expect(original.playerTwo.atk(body)).toBe(6);
});
function fort(target: "own" | "opposing" = "own", source = damage) {
  const g = game(fortitude),
    recipient = target === "own" ? g.playerTwo.contender() : g.playerOne.contender();
  g.playerOne.play(source, recipient);
  g.playerTwo.respond(fortitude, recipient);
  settle(g);
  return g;
}
it.each(["own", "opposing"] as const)(
  "Burning Fortitude prevents one damage and buffs the %s Contender",
  (side) => {
    const g = fort(side),
      p = side === "own" ? g.playerTwo : g.playerOne;
    expect(p.health()).toBe(28);
    expect(p.dfn(p.contender())).toBe(0);
    g.playerOne.playAndResolve(damage, p.contender());
    expect(p.health()).toBe(24);
    g.playerOne.endTurn();
    expect(p.dfn(p.contender())).toBe(0);
  },
);
it("a one-damage event consumes Burning Fortitude's one damage barrier", () => {
  const g = fort("own", ping);
  expect(g.playerTwo.health()).toBe(30);
  g.playerOne.playAndResolve(damage, g.playerTwo.contender());
  expect(g.playerTwo.health()).toBe(27);
});
it("Burning Fortitude does not prevent damage to the other Contender", () => {
  const g = game(fortitude);
  g.playerOne.play(damage, g.playerOne.contender());
  g.playerTwo.respond(fortitude, g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.health()).toBe(26);
  expect(g.playerTwo.health()).toBe(30);
  g.playerOne.playAndResolve(damage, g.playerTwo.contender());
  expect(g.playerTwo.health()).toBe(28);
});
it("an unused Burning Fortitude barrier and stat bonus expire at turn end", () => {
  const g = game(fortitude);
  g.playerOne.play(resource);
  g.playerTwo.respond(fortitude, g.playerTwo.contender());
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.playAndResolve(damage, g.playerTwo.contender());
  expect(g.playerTwo.health()).toBe(26);
});
it("a copied Burning Fortitude barrier remains consumable once", () => {
  const original = game(fortitude);
  original.playerOne.play(resource);
  original.playerTwo.respond(fortitude, original.playerTwo.contender());
  settle(original);
  const g = Spec.fromState(structuredClone(original.state));
  g.playerOne.playAndResolve(damage, g.playerTwo.contender());
  expect(g.playerTwo.health()).toBe(28);
  expect(original.playerTwo.health()).toBe(30);
});
it("Burning Fortitude rejects Clash targets without payment or a state change", () => {
  const g = game(fortitude);
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(fortitude, g.playerTwo.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Burning Fortitude prevents the next clash damage as well as non-clash damage", () => {
  const g = game(fortitude);
  g.playerOne.play(resource);
  g.playerTwo.respond(fortitude, g.playerTwo.contender());
  settle(g);
  g.playerOne.attack(body, g.playerTwo.contender());
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(28);
});
