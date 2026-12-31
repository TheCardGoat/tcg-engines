import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveKeywords } from "../../index.ts";

const target = {
  type: "card",
  controller: "friendly",
  cardTypes: ["clash"],
  zones: ["clash"],
  chosen: true,
} as const;
const resource: AcActionCard = {
  id: "suppression-followup-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const enter = {
  kind: "triggered",
  text: "Enter: draw four cards",
  trigger: { event: "enterPlay" },
  effects: [{ type: "draw", controller: "friendly", amount: 4 }],
} as const;
const body: AcClashCard = {
  id: "suppression-followup-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
  abilities: [enter],
};
const foe: AcClashCard = { ...body, id: "suppression-followup-foe" };
function action(id: string, effects: readonly AcEffect[]): AcActionCard {
  return { ...resource, id, effects };
}
const suppress = action("suppression-followup-suppress", [{ type: "suppressAbilities", target }]);
const replay = action("suppression-followup-replay", [{ type: "replayEnter", target }]);
const grantEnter = action("suppression-followup-grant-enter", [
  {
    type: "grantAbility",
    target,
    duration: "endOfTurn",
    ability: {
      ...enter,
      text: "Enter: draw one card",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  },
]);
const grantAwe = action("suppression-followup-grant-awe", [
  {
    type: "gainKeyword",
    target,
    keyword: "awe-factor",
    duration: "endOfTurn",
  },
]);
const magnitudeAbility = {
  kind: "static",
  text: "Banished cards count towards Magnitude",
  additionalMagnitudeZones: ["banished"],
} as const;
const grantMagnitude = action("suppression-followup-grant-magnitude", [
  {
    type: "grantAbility",
    target,
    duration: "endOfTurn",
    ability: magnitudeAbility,
  },
]);
const probe = action("suppression-followup-probe", [
  {
    type: "conditional",
    condition: { type: "magnitudeAtLeast", value: 10 },
    then: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
  },
]);
const banish = action("suppression-followup-banish", [
  {
    type: "banish",
    target: { type: "card", controller: "friendly", zones: ["oblivion"] },
  },
]);
function fixture(printedMagnitude = false) {
  const host = printedMagnitude ? { ...body, abilities: [enter, magnitudeAbility] } : body;
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      resource,
      host,
      foe,
      suppress,
      replay,
      grantEnter,
      grantMagnitude,
      grantAwe,
      probe,
      banish,
    ],
    playerOne: {
      health: 20,
      clash: [host],
      hand: [suppress, suppress, replay, grantEnter, grantMagnitude, grantAwe, probe, banish],
      oblivion: Array.from({ length: 12 }, () => resource),
    },
    playerTwo: { clash: [foe] },
  });
  g.playerOne.playAndResolve(banish);
  return g;
}
function play(g: Spec, card: AcActionCard) {
  g.playerOne.playAndResolve(card, g.playerOne.at(body, "clash"));
}
it("replays an Enter ability granted after suppression without replaying printed Enter", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantEnter);
  const before = g.playerOne.handCount();
  play(g, replay);
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(0);
});
it("does not replay an Enter ability granted before suppression", () => {
  const g = fixture();
  play(g, grantEnter);
  play(g, suppress);
  const before = g.playerOne.handCount();
  play(g, replay);
  expect(g.playerOne.handCount()).toBe(before - 1);
});
it("replays printed and granted Enter abilities without suppression", () => {
  const g = fixture();
  play(g, grantEnter);
  const before = g.playerOne.handCount();
  play(g, replay);
  expect(g.playerOne.handCount()).toBe(before + 4);
});
it("replays Awe Factor granted after suppression", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantAwe);
  play(g, replay);
  expect(g.playerTwo.atk(g.playerTwo.at(foe, "clash"))).toBe(0);
  expect(effectiveKeywords(g.state, g.playerOne.at(body, "clash").instanceId)).toContain(
    "awe-factor",
  );
});
it("counts added Magnitude zones from a static granted after suppression", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantMagnitude);
  play(g, probe);
  expect(g.playerOne.health()).toBe(21);
});
it("removes Magnitude zone modifiers granted before suppression", () => {
  const g = fixture();
  play(g, grantMagnitude);
  play(g, suppress);
  play(g, probe);
  expect(g.playerOne.health()).toBe(20);
});
it("removes a later Magnitude zone modifier on a second suppression", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantMagnitude);
  play(g, suppress);
  play(g, probe);
  expect(g.playerOne.health()).toBe(20);
});
it.each([false, true])("printed Magnitude zone modifiers respect suppression: %s", (suppressed) => {
  const g = fixture(true);
  if (suppressed) play(g, suppress);
  play(g, probe);
  expect(g.playerOne.health()).toBe(suppressed ? 20 : 21);
});
it("retains granted Magnitude zone modifiers in a saved state", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantMagnitude);
  const copy = Spec.fromState(structuredClone(g.state));
  play(copy, probe);
  expect(copy.playerOne.health()).toBe(21);
  expect(g.playerOne.health()).toBe(20);
});
it("a second suppression removes a later granted Enter ability", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantEnter);
  play(g, suppress);
  const before = g.playerOne.handCount();
  play(g, replay);
  expect(g.playerOne.handCount()).toBe(before - 1);
});
it("retains later granted Enter abilities through a saved state", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantEnter);
  const copy = Spec.fromState(structuredClone(g.state));
  const before = copy.playerOne.handCount();
  play(copy, replay);
  expect(copy.playerOne.handCount()).toBe(before);
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.state.deckOrder["player-one"].length).toBe(
    copy.state.deckOrder["player-one"].length + 1,
  );
});
it("a temporary Magnitude zone grant expires at turn end", () => {
  const g = fixture();
  play(g, suppress);
  play(g, grantMagnitude);
  g.playerOne.endTurn();
  g.playerOne.turn("skip");
  play(g, probe);
  expect(g.playerOne.health()).toBe(20);
});
