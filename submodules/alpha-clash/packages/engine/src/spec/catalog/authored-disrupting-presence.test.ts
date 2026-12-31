import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect, AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../../index.ts";

const presence = getCard("ac-ac4-114");
const resource: AcActionCard = {
  id: "presence-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "presence-genesis",
  name: "Genesis, Emissary of Chaos",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 1,
  defense: 0,
};
const otherHero: AcContenderCard = { ...hero, id: "presence-other-hero", name: "Other" };
const host: AcClashCard = {
  id: "presence-host",
  name: "Host",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
  keywords: ["flight", "awe-factor"],
  keywordValues: { "awe-factor": 3 },
  abilities: [
    { kind: "static", text: "+2 ATK", statMod: { target: { type: "self" }, attack: 2 } },
    {
      kind: "activated",
      text: "Draw",
      phase: "primary",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Attack draw",
      trigger: { event: "attackDeclared" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const target = { type: "card", zones: ["clash"], chosen: true } as const;
const suppress: AcActionCard = {
  ...resource,
  id: "presence-suppress",
  effects: [{ type: "suppressAbilities", target }],
};
const flight: AcActionCard = {
  ...resource,
  id: "presence-flight",
  effects: [{ type: "gainKeyword", target, keyword: "flight", duration: "endOfTurn" }],
};
const numbered: AcActionCard = {
  ...resource,
  id: "presence-numbered",
  effects: [{ type: "gainKeyword", target, keyword: "awe-factor", duration: "endOfTurn" }],
};
function grant(
  id: string,
  ability: Extract<AcEffect, { type: "grantAbility" }>["ability"],
): AcActionCard {
  return {
    ...resource,
    id,
    effects: [{ type: "grantAbility", target, ability, duration: "endOfTurn" }],
  };
}
const triggered = grant("presence-trigger", {
  kind: "triggered",
  text: "Later attack draw",
  trigger: { event: "attackDeclared" },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const activated = grant("presence-activate", {
  kind: "activated",
  text: "Later draw",
  phase: "primary",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const stat = grant("presence-static", {
  kind: "static",
  text: "Later +4 ATK",
  statMod: { target: { type: "self" }, attack: 4 },
});
const oldProvider: AcClashCard = {
  ...host,
  id: "presence-old-provider",
  name: "Old provider",
  keywords: [],
  keywordValues: {},
  abilities: [
    {
      kind: "static",
      text: "Grant Breakthrough",
      grantKeyword: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
        keyword: "breakthrough",
      },
    },
  ],
};
const newProvider: AcClashCard = {
  ...oldProvider,
  id: "presence-new-provider",
  name: "New provider",
  abilities: [
    {
      kind: "static",
      text: "Grant Flight",
      grantKeyword: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
        keyword: "flight",
      },
    },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "presence-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(old = false, face = hero, resources = [resource, resource]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      resource,
      host,
      hero,
      otherHero,
      suppress,
      flight,
      numbered,
      triggered,
      activated,
      stat,
      oldProvider,
      newProvider,
      negate,
      face,
      ...resources,
    ],
    playerOne: {
      contender: otherHero,
      hand: [suppress, flight, numbered, triggered, activated, stat, newProvider, negate],
      clash: old ? [host, oldProvider] : [host],
      deck: Array.from({ length: 12 }, () => resource),
    },
    playerTwo: { contender: face, hand: [presence], resource: resources, clash: [host] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, card: AcActionCard) {
  g.playerOne.play(card, g.playerOne.at(host, "clash"));
  settle(g);
}
it("suppression removes printed keywords, numbered values, and statics", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual([]);
  expect(keywordValue(g.state, t.instanceId, "awe-factor")).toBe(0);
  expect(g.playerOne.atk(t)).toBe(3);
});
it("a keyword granted after suppression works", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  play(g, flight);
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual(["flight"]);
});
it("a numbered keyword granted later does not regain its old printed value", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  play(g, numbered);
  expect(keywordValue(g.state, t.instanceId, "awe-factor")).toBe(1);
});
it("a keyword granted before suppression is removed", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, flight);
  play(g, suppress);
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual([]);
});
it("a later granted static works while the printed static stays suppressed", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  play(g, stat);
  expect(g.playerOne.atk(t)).toBe(7);
});
it("static discovery keeps only grants after the latest suppression across a saved state", () => {
  const secondGrant = { ...stat, id: "presence-second-static" };
  const thirdGrant = { ...stat, id: "presence-third-static" };
  const secondSuppress = { ...suppress, id: "presence-second-suppress" };
  let g = Spec.fromFixture({
    definitions: [host, stat, secondGrant, thirdGrant, suppress, secondSuppress],
    playerOne: {
      clash: [host],
      hand: [stat, suppress, secondGrant, secondSuppress, thirdGrant],
    },
  });
  expect(g.playerOne.atk(host)).toBe(5);
  for (const [card, attack] of [
    [stat, 9],
    [suppress, 3],
    [secondGrant, 7],
    [secondSuppress, 3],
    [thirdGrant, 7],
  ] as const) {
    play(g, card);
    expect(g.playerOne.atk(host)).toBe(attack);
    g = Spec.fromState(structuredClone(g.state));
    expect(g.playerOne.atk(host)).toBe(attack);
  }
});
it("a later granted activated ability can be used but a printed activation cannot", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  play(g, activated);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: t.instanceId,
      abilityIndex: 1,
    }),
  ).toBeTruthy();
  const before = g.playerOne.handCount();
  g.run({ type: "activateAbility", playerId: "player-one", cardId: t.instanceId, abilityIndex: 3 });
  settle(g);
  expect(g.playerOne.handCount()).toBe(before + 1);
});
it("a later granted trigger fires while the printed trigger stays suppressed", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  play(g, triggered);
  const before = g.playerOne.handCount();
  g.playerOne.attack(t, g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.handCount()).toBe(before + 1);
});
it("a previously granted trigger is suppressed", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  play(g, triggered);
  play(g, suppress);
  const before = g.playerOne.handCount();
  g.playerOne.attack(t, g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.handCount()).toBe(before);
});
it("existing external grants are removed and a provider entering later can grant a new ability", () => {
  const g = fixture(true);
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual([]);
  g.playerOne.play(newProvider);
  settle(g);
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual(["flight"]);
});
it("a second suppression removes a later grant", () => {
  const h = Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, host, suppress, flight],
    playerOne: { hand: [suppress, suppress, flight], clash: [host] },
  });
  play(h, suppress);
  play(h, flight);
  play(h, suppress);
  expect(effectiveKeywords(h.state, h.playerOne.at(host, "clash").instanceId)).toEqual([]);
});
it("suppression and its grant history survive a saved state", () => {
  const g = fixture(true);
  play(g, suppress);
  const copy = Spec.fromState(structuredClone(g.state));
  play(copy, flight);
  expect(effectiveKeywords(copy.state, copy.playerOne.at(host, "clash").instanceId)).toEqual([
    "flight",
  ]);
  expect(effectiveKeywords(g.state, g.playerOne.at(host, "clash").instanceId)).toEqual([]);
});
it("printed and existing external abilities return when suppression expires", () => {
  const g = fixture(true);
  const t = g.playerOne.at(host, "clash");
  play(g, suppress);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual(
    expect.arrayContaining(["flight", "awe-factor", "breakthrough"]),
  );
  expect(g.playerOne.atk(t)).toBe(5);
});
it("Disrupting Presence prevents clash damage and suppresses the declared opposing Clash with Genesis", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  g.playerOne.attack(t, g.playerTwo.contender());
  g.playerTwo.respond(presence, t);
  settle(g);
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual([]);
  expect(g.playerOne.atk(t)).toBe(3);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(30);
  expect(g.playerTwo.at(presence, "oblivion")).toBeDefined();
});
it("without Genesis, Disrupting Presence prevents damage and does not suppress the target", () => {
  const g = fixture(false, otherHero);
  const t = g.playerOne.at(host, "clash");
  g.playerOne.attack(t, g.playerTwo.contender());
  g.playerTwo.respond(presence, t);
  settle(g);
  expect(effectiveKeywords(g.state, t.instanceId)).toContain("flight");
  expect(g.playerOne.atk(t)).toBe(5);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(30);
});
it("negating Disrupting Presence prevents neither abilities nor clash damage", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  g.playerOne.attack(t, g.playerTwo.contender());
  g.playerTwo.respond(presence, t);
  g.playerOne.respond(negate);
  settle(g);
  expect(effectiveKeywords(g.state, t.instanceId)).toContain("flight");
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(25);
});
it.each(["missing", "friendly"])(
  "Disrupting Presence rejects a %s target before payment",
  (kind) => {
    const g = fixture();
    g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.contender());
    const before = structuredClone(g.state);
    g.playerTwo.respondFail(
      presence,
      kind === "missing" ? undefined : g.playerTwo.at(host, "clash"),
    );
    expect(g.state).toEqual(before);
  },
);
it("suppression lasts beyond the Clash and expires at turn end", () => {
  const g = fixture();
  const t = g.playerOne.at(host, "clash");
  g.playerOne.attack(t, g.playerTwo.contender());
  g.playerTwo.respond(presence, t);
  settle(g);
  g.clashToDamage();
  expect(effectiveKeywords(g.state, t.instanceId)).toEqual([]);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(effectiveKeywords(g.state, t.instanceId)).toContain("flight");
});
it("Disrupting Presence requires two resources", () => {
  const g = fixture(false, hero, [resource]);
  g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(presence, g.playerOne.at(host, "clash"));
  expect(g.state).toEqual(before);
});
it("Disrupting Presence requires a blue resource", () => {
  const red: AcActionCard = { ...resource, id: "presence-red", colors: ["red"] };
  const g = fixture(false, hero, [red, red]);
  g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(presence, g.playerOne.at(host, "clash"));
  expect(g.state).toEqual(before);
});
