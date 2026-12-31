import { expect, it } from "vite-plus/test";
import { getCard, action, clashCard as clash } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  triggers,
  roundTrip,
  resolve,
  select,
} from "./nexus-helpers.ts";

const aster = gallery("ac5-090"),
  titan = gallery("ac5-097"),
  effort = gallery("ac5-098"),
  overlord = gallery("ac5-099"),
  preeminent = gallery("ac5-100");
const apex = getCard("ac-ac4-146"),
  sonoro = getCard("ac-ac1-027"),
  warcry = getCard("ac-ac1-058");
const dark = clash({
  id: "dark-probe",
  name: "Dark",
  attack: 1,
  defense: 2,
  affiliation: "harbinger",
  colors: ["black"],
  cost: { total: 0 },
});
const draw = clash({
  ...dark,
  affiliation: "harbinger",
  id: "red-probe",
  name: "Red",
  colors: ["red"],
});
const outsider = clash({ ...dark, id: "outsider", name: "Outsider", affiliation: "rogue" });
const pulse = action({
  id: "portal-probe",
  name: "Pulse",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "activatePortal" }],
});
const clean = action({
  id: "loss-probe",
  name: "Loss",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        zones: ["clash"],
        controller: "opponent",
        cardTypes: ["clash"],
        affiliations: ["harbinger"],
      },
    },
    {
      type: "defeat",
      target: {
        type: "card",
        zones: ["clash"],
        controller: "opponent",
        cardTypes: ["clash"],
        affiliations: ["alpha"],
      },
    },
  ],
});
const definitions = [...stagedCardData, dark, draw, outsider, pulse, clean];

it("AC5-090 grants the next matching entry all of its color abilities and consumes the grant once", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: aster,
      hand: [outsider, apex, dark],
      resource: [blue, green],
      banished: [blue, warcry, getCard("ac-ac1-032")],
    },
    playerTwo: { oblivion: [sonoro], deck: [red, black] },
  });
  const top = g.state.deckOrder["player-two"][0],
    under = g.playerTwo.at(sonoro, "oblivion").instanceId;
  g.playerOne.activate(g.playerOne.contender(), 1);
  triggers(g);
  g = roundTrip(g);
  g.playerOne.play(outsider);
  triggers(g);
  expect(g.state.nextEntryGrants).toHaveLength(1);
  g.playerOne.play(apex);
  triggers(g);
  const id = g.playerOne.at(apex, "clash").instanceId;
  expect(g.state.cards[id].temporaryMods.filter((m) => m.grantedAbility)).toHaveLength(2);
  for (let n = 0; n < 3 && g.state.pendingChoices.length; n++) {
    const c = g.state.pendingChoices[0];
    if (c.kind === "option") resolve(g, "yes");
    else if (c.kind === "modal") {
      expect(c.options.map((o) => o.label)).not.toContain(getCard("ac-ac1-032").name);
      select(g, warcry.name);
    } else throw Error("Unexpected entry choice " + c.kind);
    triggers(g);
  }
  expect(g.playerOne.hand(warcry)).toBeDefined();
  expect(g.state.deckOrder["player-two"].slice(0, 2)).toEqual([top, under]);
  expect(g.state.deckOrder["player-one"]).not.toContain(under);
  g.playerOne.play(dark);
  triggers(g);
  expect(
    g.state.cards[g.playerOne.at(dark, "clash").instanceId].temporaryMods.filter(
      (m) => m.grantedAbility,
    ),
  ).toHaveLength(0);
});
it("black may banish one card from each Oblivion and red must discard after drawing", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: aster, hand: [dark], oblivion: [black, blue] },
    playerTwo: { oblivion: [red, green] },
  });
  g.playerOne.activate(g.playerOne.contender(), 1);
  triggers(g);
  g.playerOne.play(dark);
  triggers(g);
  select(g, black.name);
  select(g, red.name);
  triggers(g);
  expect(g.playerOne.at(black, "banished")).toBeDefined();
  expect(g.playerTwo.at(red, "banished")).toBeDefined();
  expect(g.playerTwo.at(green, "oblivion")).toBeDefined();
  const r = Spec.fromFixture({
    definitions,
    playerOne: { contender: aster, hand: [draw, blue], deck: [green, red] },
  });
  r.playerOne.activate(r.playerOne.contender(), 1);
  triggers(r);
  r.playerOne.play(draw);
  triggers(r);
  resolve(r, r.playerOne.hand(blue).instanceId);
  expect(r.playerOne.hand(green)).toBeDefined();
  expect(r.playerOne.at(blue, "oblivion")).toBeDefined();
});
it("AC5-090 stays inactive before engagement and pays for Foretell on the next entry", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: aster,
      resource: [white, white],
      hand: [draw, warcry],
      deck: [green, red, blue],
    },
  });
  g.playerOne.play(draw);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.playerOne.activate(g.playerOne.contender(), 1);
  triggers(g);
  g.playerOne.play(warcry);
  triggers(g);
  expect(g.state.pendingChoices[0]).toBeDefined();
  expect(
    g.state.cards[g.playerOne.at(warcry, "clash").instanceId].temporaryMods.some(
      (m) => m.grantedAbility,
    ),
  ).toBe(true);
});
it.each([true, false])(
  "losing a Harbinger and an Alpha draws only once on an opposing turn (Portal %s)",
  (portalOpen) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen,
      playerOne: { contender: aster, clash: [dark, green], deck: [blue, red, black] },
      playerTwo: { hand: [clean] },
    });
    const a = g.playerOne;
    expect(a.atk(a.contender())).toBe(Number(portalOpen));
    expect(a.dfn(a.contender())).toBe(1 - Number(portalOpen));
    a.endTurn();
    triggers(g);
    g.playerTwo.pass();
    g.playerTwo.play(clean);
    triggers(g);
    expect(a.at(dark, "oblivion")).toBeDefined();
    expect(a.at(green, "oblivion")).toBeDefined();
    expect(a.handCount()).toBe(Number(portalOpen));
  },
);
it("AC5-097 opening the Portal draws once; closing and reopening it does not draw again", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [titan], hand: [pulse, pulse, pulse], deck: [blue, green, red] },
  });
  for (const open of [true, false, true]) {
    g.playerOne.play(pulse);
    triggers(g);
    expect(g.state.portalOpen).toBe(open);
    expect(g.state.deckOrder["player-one"]).toHaveLength(2);
  }
});
it("Maximum Effort and The Preeminent count first plays, not entries", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [effort],
      resource: [green, green, green, blue, blue],
      hand: [green, apex, apex],
    },
    playerTwo: { clash: [preeminent] },
  });
  const a = g.playerOne,
    enemy = g.playerTwo.atk(preeminent);
  a.play(green);
  triggers(g);
  expect(effectiveKeywords(g.state, a.at(green, "clash").instanceId)).toContain("observant");
  a.play(apex);
  triggers(g);
  const first = a.at(apex, "clash").instanceId;
  expect(keywordValue(g.state, first, "awe-factor")).toBe(2);
  expect(g.playerTwo.atk(preeminent)).toBe(enemy - 2);
  expect(effectiveKeywords(g.state, first)).not.toContain("observant");
  a.play(apex);
  triggers(g);
  expect(g.playerTwo.atk(preeminent)).toBe(enemy - 2);
  expect(
    a
      .instances(apex)
      .map((c) => keywordValue(g.state, c.instanceId, "awe-factor"))
      .sort(),
  ).toEqual([0, 2]);
});
it("Supreme Overlord can activate the Portal only if it was already activated this turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [pulse], clash: [green] },
    playerTwo: { clash: [overlord] },
  });
  g.playerOne.play(pulse);
  triggers(g);
  g.playerOne.attack(green, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([overlord]);
  triggers(g);
  resolve(g, "yes");
  expect(g.state.portalOpen).toBe(false);
});
