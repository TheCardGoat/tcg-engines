import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const cyclone = getCard("ac-ac7-105"),
  grace = getCard("ac-ac7-106");
const hero: AcContenderCard = {
  id: "cg-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
};
const resource: AcActionCard = {
  id: "cg-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const attacker: AcClashCard = {
  id: "cg-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const other: AcClashCard = { ...attacker, id: "cg-other", name: "Other" };
const cancel: AcActionCard = {
  ...resource,
  id: "cg-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...cancel,
  id: "cg-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const barrier: AcActionCard = {
  ...cancel,
  id: "cg-barrier",
  name: "Barrier",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "card", zones: ["clash"], chosen: true },
      amount: 3,
      damageType: "non-clash",
      duration: "endOfTurn",
    },
  ],
};
const engage: AcActionCard = {
  ...cancel,
  id: "cg-engage",
  name: "Engage",
  effects: [{ type: "engage", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function fixture(action = cyclone, host = attacker, attack = true, whiteCount = 2, health = 30) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, attacker, other, host, cancel, bounce, barrier, engage],
    playerOne: {
      contender: hero,
      clash: [host, other],
      hand: [cancel, bounce, barrier, engage, resource],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [other],
      hand: [action],
      resource: Array.from({ length: whiteCount }, () => resource),
      health,
      deck: [resource, resource],
    },
  });
  if (attack) g.playerOne.attack(host, g.playerTwo.contender());
  return g;
}
function settle(g: Spec) {
  for (
    let i = 0;
    i < 30 &&
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length;
    i++
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("Cyclone Arrow engages a chosen opposing ready Clash, not merely the attacker", () => {
  const g = fixture();
  const target = g.playerOne.at(other, "clash");
  g.playerTwo.respond(cyclone, target);
  settle(g);
  expect(target.ready).toBe(false);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.playerTwo.at(cyclone, "oblivion")).toBeDefined();
});
it("Cyclone Arrow can choose the already engaged attacker", () => {
  const g = fixture();
  g.playerTwo.respond(cyclone, attacker);
  settle(g);
  expect(g.playerOne.at(attacker, "clash").ready).toBe(false);
});
it("Cyclone Arrow rejects a friendly Clash before payment", () => {
  const g = fixture(),
    before = structuredClone(g.state);
  g.playerTwo.respondFail(cyclone, g.playerTwo.at(other, "clash"));
  expect(g.state).toEqual(before);
});
it("Cyclone Arrow rejects a Contender target", () => {
  const g = fixture(),
    before = structuredClone(g.state);
  g.playerTwo.respondFail(cyclone, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("Cyclone Arrow cannot be played in Primary", () => {
  const g = fixture(cyclone, attacker, false),
    before = structuredClone(g.state);
  g.playerTwo.playFail(cyclone, other);
  expect(g.state).toEqual(before);
});
it("Cyclone Arrow requires WW rather than one white and another color", () => {
  const blue: AcActionCard = { ...resource, id: "cg-blue", colors: ["blue"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, attacker, blue],
    playerOne: { contender: hero, clash: [attacker] },
    playerTwo: { contender: hero, hand: [cyclone], resource: [resource, blue] },
  });
  g.playerOne.attack(attacker, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(cyclone, attacker);
  expect(g.state).toEqual(before);
});
it("Cyclone Arrow rechecks an opposing target that returns to hand", () => {
  const g = fixture();
  const target = g.playerOne.at(other, "clash");
  g.playerTwo.respond(cyclone, target);
  g.playerOne.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(target.ready).toBe(true);
});
it("Cyclone Arrow keeps its target through a save", () => {
  const g = fixture();
  g.playerTwo.respond(cyclone, g.playerOne.at(other, "clash"));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerOne.at(other, "clash").ready).toBe(false);
});
it("negation prevents Cyclone Arrow's engagement", () => {
  const g = fixture();
  g.playerTwo.respond(cyclone, g.playerOne.at(other, "clash"));
  g.playerOne.respond(cancel);
  settle(g);
  expect(g.playerOne.at(other, "clash").ready).toBe(true);
});
it("Cyclone Arrow can engage a Clash that another response engaged first", () => {
  const g = fixture();
  const target = g.playerOne.at(other, "clash");
  g.playerTwo.respond(cyclone, target);
  g.playerOne.respond(engage, target);
  settle(g);
  expect(target.ready).toBe(false);
  expect(g.playerTwo.at(cyclone, "oblivion")).toBeDefined();
});
it("Grace Under Fire loses two health before dealing three non-Clash damage", () => {
  const g = fixture(grace),
    start = g.state.moveLog.length;
  g.playerTwo.respond(grace, attacker);
  settle(g);
  expect(g.playerTwo.health()).toBe(28);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.playerOne.at(attacker, "clash").phaseDamage).toBe(3);
  const log = g.state.moveLog.slice(start);
  expect(log.findIndex((e) => e.type === "effect.health")).toBeLessThan(
    log.findIndex((e) => e.type === "effect.damage"),
  );
});
it("Grace Under Fire defeats a defense-three attacker", () => {
  const low: AcClashCard = { ...attacker, defense: 3 };
  const g = fixture(grace, low);
  g.playerTwo.respond(grace, low);
  settle(g);
  expect(g.playerOne.at(low, "oblivion")).toBeDefined();
  expect(g.playerTwo.health()).toBe(28);
});
it("Grace Under Fire needs no Savior symbol on its controller", () => {
  const g = fixture(grace);
  g.playerTwo.respond(grace, attacker);
  settle(g);
  expect(g.playerTwo.health()).toBe(28);
});
it("Grace Under Fire rejects a nonattacking Clash", () => {
  const g = fixture(grace),
    before = structuredClone(g.state);
  g.playerTwo.respondFail(grace, g.playerOne.at(other, "clash"));
  expect(g.state).toEqual(before);
});
it("Grace Under Fire rejects an attacking Contender", () => {
  const g = fixture(grace, attacker, false);
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(grace, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("Grace Under Fire requires its target before payment", () => {
  const g = fixture(grace),
    before = structuredClone(g.state);
  g.playerTwo.respondFail(grace);
  expect(g.state).toEqual(before);
});
it("Grace Under Fire fails without enough resources", () => {
  const g = fixture(grace, attacker, true, 1),
    before = structuredClone(g.state);
  g.playerTwo.respondFail(grace, attacker);
  expect(g.state).toEqual(before);
});
it("a removed Grace target prevents both the health loss and the damage", () => {
  const g = fixture(grace);
  g.playerTwo.respond(grace, attacker);
  g.playerOne.respond(bounce, attacker);
  settle(g);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.playerOne.at(attacker, "hand")).toBeDefined();
});
it("negation prevents Grace's health loss and damage", () => {
  const g = fixture(grace);
  g.playerTwo.respond(grace, attacker);
  g.playerOne.respond(cancel);
  settle(g);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.playerOne.dfn(attacker)).toBe(8);
});
it("prevented damage does not undo Grace's mandatory health loss", () => {
  const g = fixture(grace);
  g.playerTwo.respond(grace, attacker);
  g.playerOne.respond(barrier, attacker);
  settle(g);
  expect(g.playerTwo.health()).toBe(28);
  expect(g.playerOne.dfn(attacker)).toBe(8);
});
it("Grace keeps its compound effect across a save", () => {
  const g = fixture(grace);
  g.playerTwo.respond(grace, attacker);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.health()).toBe(28);
  expect(saved.playerOne.dfn(attacker)).toBe(5);
});
it("Grace's damage still resolves before state-based loss at two health", () => {
  const g = fixture(grace, attacker, true, 2, 2);
  g.playerTwo.respond(grace, attacker);
  settle(g);
  expect(g.state.phase).toEqual({
    name: "complete",
    winner: "player-one",
    reason: "contenderDefeated",
  });
  expect(g.playerOne.at(attacker, "clash").phaseDamage).toBe(3);
});
