import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const demise = getCard("ac-ac4-030");
const hero: AcContenderCard = {
  id: "demise-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const death: AcContenderCard = {
  ...hero,
  id: "demise-death",
  name: "Death, Endless",
  characterName: "Death",
};
const black: AcActionCard = {
  id: "demise-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const victim: AcClashCard = {
  id: "demise-victim",
  name: "Victim",
  cardType: "clash",
  colors: [],
  cost: { total: 3 },
  attack: 1,
  defense: 8,
};
const enemy: AcClashCard = { ...victim, id: "demise-enemy", name: "Enemy" };
const recovered: AcClashCard = {
  ...victim,
  id: "demise-recovered",
  name: "Recovered",
  cost: { total: 5 },
};
const unrivaled: AcClashCard = {
  ...victim,
  id: "demise-unrivaled",
  name: "Unrivaled",
  keywords: ["unrivaled"],
};
function fixture(portal = false, contender = hero, resources = 3, shield?: AcClashCard) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: portal,
    definitions: [
      hero,
      death,
      black,
      victim,
      enemy,
      recovered,
      unrivaled,
      ...(shield ? [shield] : []),
    ],
    playerOne: {
      contender,
      hand: [demise],
      clash: [victim, ...(shield ? [shield] : [])],
      resource: Array.from({ length: resources }, () => black),
      oblivion: [recovered, unrivaled, black],
      deck: [black, black],
    },
    playerTwo: { contender: hero, clash: [enemy], oblivion: [recovered], deck: [black, black] },
  });
}
function start(g: Spec) {
  g.playerOne.play(demise, victim, undefined, [enemy]);
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function select(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing recovery choice");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
}
it("sends both declared Clash targets with a closed Portal", () => {
  const g = fixture();
  start(g);
  expect(g.playerOne.at(victim, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(enemy, "oblivion")).toBeDefined();
  expect(g.playerOne.health()).toBe(30);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("recovers a selected card engaged and loses its printed cost in health", () => {
  const g = fixture(true);
  start(g);
  select(g, "Recovered");
  expect(g.playerOne.at(recovered, "clash").ready).toBe(false);
  expect(g.playerOne.health()).toBe(25);
});
it("can recover the friendly card just sent to Oblivion", () => {
  const g = fixture(true);
  start(g);
  select(g, "Victim");
  expect(g.playerOne.at(victim, "clash").ready).toBe(false);
  expect(g.playerOne.health()).toBe(27);
});
it("offers only own non-Unrivaled Clash cards and allows declining", () => {
  const g = fixture(true);
  start(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options.map((o) => o.label)).toEqual(["Victim", "Recovered", "Done"]);
  select(g, "Done");
  expect(g.playerOne.health()).toBe(30);
});
it("preserves recovery selection across a saved state", () => {
  const g = fixture(true);
  start(g);
  const saved = Spec.fromState(structuredClone(g.state));
  select(saved, "Recovered");
  expect(saved.playerOne.health()).toBe(25);
  expect(g.playerOne.at(recovered, "oblivion")).toBeDefined();
});
it("Death reduces both the total cost and the black requirement by one", () => {
  const g = fixture(false, death, 2);
  start(g);
  expect(g.playerTwo.at(enemy, "oblivion")).toBeDefined();
});
it("without Death two black resources cannot cover the full printed cost", () => {
  const g = fixture(false, hero, 2);
  const before = structuredClone(g.state);
  g.playerOne.playFail(demise, victim, undefined, [enemy]);
  expect(g.state).toEqual(before);
});
it("rejects reversed ownership before payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(demise, enemy, undefined, [victim]);
  expect(g.state).toEqual(before);
});
it("requires both declared targets", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(demise, victim);
  expect(g.state).toEqual(before);
});

function protector(
  zone: "clash" | "oblivion",
  destination: "clash" | "oblivion",
  name: string,
): AcClashCard {
  return {
    ...victim,
    id: "demise-shield",
    name: "Shield",
    abilities: [
      {
        kind: "static",
        text: "Movement protection",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: [zone], exactNames: [name] },
          destinations: [destination],
        },
      },
    ],
  };
}
it("a protected first send prevents the opposing send but allows Portal recovery", () => {
  const g = fixture(true, hero, 3, protector("clash", "oblivion", "Victim"));
  start(g);
  expect(g.playerOne.at(victim, "clash")).toBeDefined();
  expect(g.playerTwo.at(enemy, "clash")).toBeDefined();
  select(g, "Recovered");
  expect(g.playerOne.health()).toBe(25);
});
it("a recovery guard excludes the protected card and decline costs no health", () => {
  const g = fixture(true, hero, 3, protector("oblivion", "clash", "Recovered"));
  start(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options.map((o) => o.label)).toEqual(["Victim", "Done"]);
  select(g, "Done");
  expect(g.playerOne.health()).toBe(30);
});
it("a zero-cost recovery loses no health", () => {
  const zero: AcClashCard = { ...recovered, cost: { total: 0 } };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, black, victim, enemy, zero],
    playerOne: {
      contender: hero,
      hand: [demise],
      resource: [black, black, black],
      clash: [victim],
      oblivion: [zero],
      deck: [black],
    },
    playerTwo: { contender: hero, clash: [enemy], deck: [black] },
  });
  start(g);
  select(g, "Recovered");
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.at(zero, "clash").ready).toBe(false);
});
it("the second player sends and recovers under their own control", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, black, victim, enemy, recovered],
    playerOne: { contender: hero, clash: [enemy], deck: [black] },
    playerTwo: {
      contender: hero,
      hand: [demise],
      resource: [black, black, black],
      clash: [victim],
      oblivion: [recovered],
      deck: [black],
    },
  });
  g.playerTwo.play(demise, victim, undefined, [enemy]);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  select(g, "Recovered");
  expect(g.playerTwo.health()).toBe(25);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerTwo.at(recovered, "clash").ready).toBe(false);
});

function responseFixture(effect: AcActionCard["effects"][number], portal = false) {
  const quick: AcActionCard = {
    ...black,
    id: "demise-response",
    name: "Response",
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [effect],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: portal,
    definitions: [hero, black, victim, enemy, recovered, quick],
    playerOne: {
      contender: hero,
      hand: [demise],
      resource: [black, black, black],
      clash: [victim],
      oblivion: [recovered],
      deck: [black],
    },
    playerTwo: { contender: hero, hand: [quick], clash: [enemy], deck: [black] },
  });
  g.playerOne.play(demise, victim, undefined, [enemy]);
  return { g, quick };
}
function settle(g: Spec) {
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("a moved friendly target prevents the second send while the Portal choice still resolves", () => {
  const { g, quick } = responseFixture(
    {
      type: "returnToHand",
      target: { type: "card", controller: "opponent", zones: ["clash"], chosen: true },
    },
    true,
  );
  g.playerTwo.respond(quick, victim);
  settle(g);
  expect(g.playerOne.at(victim, "hand")).toBeDefined();
  expect(g.playerTwo.at(enemy, "clash")).toBeDefined();
  select(g, "Recovered");
  expect(g.playerOne.health()).toBe(25);
});
it("an opposing target that leaves still permits the friendly send", () => {
  const { g, quick } = responseFixture({
    type: "returnToHand",
    target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
  });
  g.playerTwo.respond(quick, enemy);
  settle(g);
  expect(g.playerTwo.at(enemy, "hand")).toBeDefined();
  expect(g.playerOne.at(victim, "oblivion")).toBeDefined();
});
it.each([false, true])("uses the Portal state at resolution after a response from %s", (open) => {
  const { g, quick } = responseFixture({ type: "activatePortal" }, open);
  g.playerTwo.respond(quick);
  settle(g);
  expect(g.state.portalOpen).toBe(!open);
  if (open) expect(g.state.pendingChoices).toHaveLength(0);
  else {
    select(g, "Done");
    expect(g.playerOne.health()).toBe(30);
  }
});
it("negation prevents both sends and recovery", () => {
  const { g, quick } = responseFixture({ type: "negate" }, true);
  g.playerTwo.respond(quick);
  settle(g);
  expect(g.playerOne.at(victim, "clash")).toBeDefined();
  expect(g.playerTwo.at(enemy, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(30);
});
