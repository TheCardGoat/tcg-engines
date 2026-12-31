import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const fortification = getCard("ac-ac4-084"),
  flight = getCard("ac-ac6-067"),
  wind = getCard("ac-ac7-103");
const hero: AcContenderCard = {
  id: "fw-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
};
const resource: AcActionCard = {
  id: "fw-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white", "green"],
  cost: { total: 0 },
  effects: [],
};
const clash: AcClashCard = {
  id: "fw-clash",
  name: "Conquest, Probe",
  cardType: "clash",
  affiliation: "harbinger",
  colors: [],
  cost: { total: 3 },
  attack: 3,
  defense: 8,
};
const dragon: AcClashCard = {
  ...clash,
  id: "fw-dragon",
  name: "Dragon Probe",
  symbols: ["dragon"],
  affiliation: "dragon",
};
const windhoof: AcClashCard = { ...clash, id: "fw-windhoof", name: "Windhoof, Probe" };
const bounce: AcActionCard = {
  ...resource,
  id: "fw-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function fixture(
  action = fortification,
  host = clash,
  oneHero = hero,
  support?: AcClashCard,
  twoSupport?: AcClashCard,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      resource,
      clash,
      dragon,
      windhoof,
      host,
      oneHero,
      bounce,
      ...(support ? [support] : []),
      ...(twoSupport ? [twoSupport] : []),
    ],
    playerOne: {
      contender: oneHero,
      hand: [action],
      resource: [resource, resource, resource],
      clash: [{ card: host, ready: false }, ...(support ? [support] : [])],
      deck: [resource, resource, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [bounce],
      clash: twoSupport ? [twoSupport] : [],
      deck: [resource, resource, resource],
    },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec, action: typeof fortification, target?: AcClashCard) {
  g.playerOne.play(action, target);
  settle(g);
}
it("Fortification grants Undisputed and one attack to Conquest", () => {
  const g = fixture();
  start(g, fortification, clash);
  expect(effectiveKeywords(g.state, g.playerOne.at(clash, "clash").instanceId)).toContain(
    "undisputed",
  );
  expect(g.playerOne.atk(clash)).toBe(4);
  expect(g.playerOne.dfn(clash)).toBe(8);
});
it("another Harbinger gains Undisputed without Conquest's attack bonus", () => {
  const other: AcClashCard = { ...clash, name: "Harbinger Probe" };
  const g = fixture(fortification, other);
  start(g, fortification, other);
  expect(g.playerOne.atk(other)).toBe(3);
  expect(effectiveKeywords(g.state, g.playerOne.at(other, "clash").instanceId)).toContain(
    "undisputed",
  );
});
it("Conquest outside the Harbinger affiliation is an illegal Fortification target", () => {
  const other: AcClashCard = { ...clash, affiliation: "alpha" };
  const g = fixture(fortification, other),
    before = structuredClone(g.state);
  g.playerOne.playFail(fortification, other);
  expect(g.state).toEqual(before);
});
it("Fortification rejects an opposing Harbinger", () => {
  const g = fixture(fortification, clash, hero, undefined, dragon),
    before = structuredClone(g.state);
  g.playerOne.playFail(fortification, dragon);
  expect(g.state).toEqual(before);
});
it("Fortification's keyword and bonus expire at end of turn", () => {
  const g = fixture();
  start(g, fortification, clash);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(clash)).toBe(3);
  expect(effectiveKeywords(g.state, g.playerOne.at(clash, "clash").instanceId)).not.toContain(
    "undisputed",
  );
});
it("Fortification's grant survives saving", () => {
  const g = fixture();
  start(g, fortification, clash);
  const saved = Spec.fromState(structuredClone(g.state));
  expect(saved.playerOne.atk(clash)).toBe(4);
  expect(effectiveKeywords(saved.state, saved.playerOne.at(clash, "clash").instanceId)).toContain(
    "undisputed",
  );
});
it("Fortification does nothing to a target returned to hand in response", () => {
  const g = fixture();
  g.playerOne.play(fortification, clash);
  g.playerTwo.respond(bounce, clash);
  settle(g);
  const returned = g.playerOne.at(clash, "hand");
  expect(returned.temporaryMods).toHaveLength(0);
});
it("Auspicious Flight grants Flight without a Dragon", () => {
  const g = fixture(flight);
  start(g, flight);
  expect(effectiveKeywords(g.state, g.playerOne.contender().instanceId)).toContain("flight");
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
});
it("Auspicious Flight sees a friendly Dragon Clash", () => {
  const g = fixture(flight, clash, hero, dragon);
  start(g, flight);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
});
it("Auspicious Flight sees its own Dragon Contender", () => {
  const dragonHero: AcContenderCard = { ...hero, name: "Dragon Hero", symbols: ["dragon"] };
  const g = fixture(flight, clash, dragonHero);
  start(g, flight);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
});
it("Auspicious Flight ignores an opposing Dragon and a Dragon name without the symbol", () => {
  const named: AcClashCard = { ...clash, name: "Dragon in Name" };
  const g = fixture(flight, named, hero, undefined, dragon);
  start(g, flight);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
});
it("Auspicious Flight rechecks Dragon control after a response", () => {
  const g = fixture(flight, clash, hero, dragon);
  g.playerOne.play(flight);
  g.playerTwo.respond(bounce, dragon);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
  expect(effectiveKeywords(g.state, g.playerOne.contender().instanceId)).toContain("flight");
});
it("Auspicious Flight's bonus and Flight expire at end of turn", () => {
  const g = fixture(flight, clash, hero, dragon);
  start(g, flight);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
  expect(effectiveKeywords(g.state, g.playerOne.contender().instanceId)).not.toContain("flight");
});
it("Second Wind readies a cost-three Clash without Windhoof and does not draw", () => {
  const g = fixture(wind);
  start(g, wind, clash);
  expect(g.playerOne.at(clash, "clash").ready).toBe(true);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Second Wind draws with a friendly Windhoof Clash", () => {
  const g = fixture(wind, clash, hero, windhoof);
  start(g, wind, clash);
  expect(g.playerOne.handCount()).toBe(1);
});
it("Second Wind draws with a Windhoof Contender despite no Destroyer symbol", () => {
  const h: AcContenderCard = { ...hero, name: "Windhoof, Contender" };
  const g = fixture(wind, clash, h);
  start(g, wind, clash);
  expect(g.playerOne.handCount()).toBe(1);
});
it("Second Wind does not count an opposing Windhoof", () => {
  const g = fixture(wind, clash, hero, undefined, windhoof);
  start(g, wind, clash);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Second Wind rejects a cost-four Clash before payment", () => {
  const expensive: AcClashCard = { ...clash, cost: { total: 4 } };
  const g = fixture(wind, expensive),
    before = structuredClone(g.state);
  g.playerOne.playFail(wind, expensive);
  expect(g.state).toEqual(before);
});
it("Second Wind can ready an opposing cost-three Clash", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, clash],
    playerOne: { contender: hero, hand: [wind], resource: [resource, resource, resource] },
    playerTwo: { contender: hero, clash: [{ card: clash, ready: false }] },
  });
  g.playerOne.play(wind, g.playerTwo.at(clash, "clash"));
  settle(g);
  expect(g.playerTwo.at(clash, "clash").ready).toBe(true);
});
it("Second Wind rechecks Windhoof presence after a response", () => {
  const g = fixture(wind, clash, hero, windhoof);
  g.playerOne.play(wind, clash);
  g.playerTwo.respond(bounce, windhoof);
  settle(g);
  expect(g.playerOne.at(clash, "clash").ready).toBe(true);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(windhoof, "hand")).toBeDefined();
});
it("Second Wind with an illegal moved target fizzles its draw as well", () => {
  const g = fixture(wind, clash, hero, windhoof);
  g.playerOne.play(wind, clash);
  g.playerTwo.respond(bounce, clash);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(clash, "hand")).toBeDefined();
});
it("Second Wind keeps its declared target across a save", () => {
  const g = fixture(wind, clash, hero, windhoof);
  g.playerOne.play(wind, clash);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerOne.at(clash, "clash").ready).toBe(true);
  expect(saved.playerOne.handCount()).toBe(1);
});
