import { it, expect } from "vite-plus/test";
import { action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  triggers,
  roundTrip,
  settle,
  resolve,
  select,
} from "./nexus-helpers.ts";
const plague = gallery("sotv-052"),
  giver = gallery("st4-002"),
  lord = gallery("st4-003"),
  warden = gallery("st4-004"),
  seed = gallery("st4-005");
const body = clashCard({
  id: "body",
  name: "Body",
  colors: [],
  affiliation: "rogue",
  attack: 2,
  defense: 8,
  cost: { total: 0 },
  keywords: ["flight"],
});
const sick = clashCard({
  ...body,
  id: "sick",
  name: "Sick",
  affiliation: "rogue",
  characterName: "Pestilence",
});
const small = clashCard({ ...body, id: "small", name: "Small", affiliation: "rogue", defense: 1 });
const kill = action({
  id: "kill",
  name: "Defeat",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const double = action({
  ...kill,
  id: "double",
  name: "More",
  effects: [
    {
      type: "addCounters",
      counter: "toxic",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
      amount: 2,
    },
  ],
});
const speed = action({
  ...kill,
  id: "speed",
  name: "Speed",
  effects: [
    {
      type: "gainKeyword",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
      keyword: "superspeed",
      duration: "endOfTurn",
    },
  ],
});
const definitions = [...stagedCardData, body, sick, small, kill, double, speed];
const resources = [red, green, blue, green, white, black];
function pickTarget(g: Spec, id: string) {
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "target" || !p.triggerTarget) throw Error("No target " + JSON.stringify(p));
  expect(p.candidates).toContain(id);
  resolve(g, id);
}
it.each([0, 1, 2, 3])(
  "SotV-052 moves exactly %i counters from one permanent and only triggers on a batch of two or more",
  (n) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: plague,
        health: 15,
        clash: [{ card: body, counters: { toxic: 3, streak: 1 } }],
        hand: [double],
      },
      playerTwo: { clash: [{ card: small, counters: { toxic: 1 } }], hand: [white] },
    });
    g.playerOne.activate(g.playerOne.contender(), 0, g.playerTwo.at(small, "clash"));
    triggers(g);
    select(g, body.name);
    triggers(g);
    g = roundTrip(g);
    resolve(g, String(n));
    settle(g);
    const a = g.playerOne,
      b = g.playerTwo;
    expect(a.at(body, "clash").counters).toMatchObject({ toxic: 3 - n, streak: 1 });
    expect(b.at(small, "clash").counters.toxic).toBe(n + 1);
    if (n >= 2) pickTarget(g, "player-two");
    else expect(g.state.pendingChoices).toHaveLength(0);
    expect(b.handCount()).toBe(n >= 2 ? 0 : 1);
    expect(a.activateFail(a.contender(), 0, b.at(small, "clash"))).toBeTruthy();
    a.play(double, b.at(small, "clash"));
    settle(g);
    if (n < 2) pickTarget(g, "player-two");
    else expect(g.state.pendingChoices).toHaveLength(0);
    triggers(g);
    expect(b.handCount()).toBe(0);
  },
);
it.each([15, 16])(
  "SotV-052 keeps later grants off opposing marked cards only, except Pestilence (health %i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: plague,
        health,
        hand: [speed],
        clash: [{ card: body, counters: { toxic: 1 } }],
      },
      playerTwo: {
        clash: [
          { card: body, counters: { toxic: 1 } },
          { card: sick, counters: { toxic: 1 } },
          small,
        ],
      },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.play(speed, b.at(body, "clash"));
    triggers(g);
    for (const id of [a.at(body, "clash"), b.at(sick, "clash"), b.at(small, "clash")])
      expect(effectiveKeywords(g.state, id.instanceId)).toContain("flight");
    for (const k of ["flight", "superspeed"] as const)
      expect(effectiveKeywords(g.state, b.at(body, "clash").instanceId).includes(k)).toBe(
        health > 15,
      );
  },
);
it("ST4-002 reduces only opposing marked cards and can defeat the last point of defense", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [giver, { card: body, counters: { toxic: 1 } }], hand: [kill] },
    playerTwo: {
      clash: [
        { card: body, counters: { toxic: 2 } },
        { card: small, counters: { toxic: 1 } },
        sick,
      ],
    },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.play(kill, giver);
  triggers(g);
  expect(a.dfn(body)).toBe(8);
  expect(b.dfn(body)).toBe(7);
  expect(b.atk(body)).toBe(1);
  expect(b.dfn(sick)).toBe(8);
  expect(b.zone(small)).toBe("oblivion");
});
it.each([true, false])(
  "ST4-003 independently chooses a first counter and then eligible permanents (first %s)",
  (take) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [{ card: body, counters: { toxic: 1 } }, small],
        hand: [lord],
        resource: resources,
      },
      playerTwo: { clash: [{ card: sick, counters: { toxic: 1 } }] },
    });
    g.playerOne.play(lord);
    triggers(g);
    resolve(g, take ? "yes" : "no");
    triggers(g);
    g = roundTrip(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("No selection");
    expect(p.options.map((o) => o.label)).not.toContain(sick.name);
    expect(p.options.map((o) => o.label)).not.toContain(small.name);
    if (take) {
      select(g, lord.name);
      triggers(g);
    }
    select(g, body.name);
    triggers(g);
    expect(g.playerOne.at(lord, "clash").counters.toxic ?? 0).toBe(take ? 2 : 0);
    expect(g.playerOne.at(body, "clash").counters.toxic).toBe(2);
    expect(g.playerTwo.at(sick, "clash").counters.toxic).toBe(1);
  },
);
it.each([4, 5])(
  "ST4-003 pays exactly five Toxic Counters to weaken and suppress the same declared target (%i)",
  (amount) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [{ card: lord, counters: { toxic: amount } }] },
      playerTwo: { clash: [body] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    if (amount < 5) {
      expect(a.activateFail(lord, 2, body)).toBeTruthy();
      return;
    }
    a.activate(lord, 2, body);
    triggers(g);
    expect(a.at(lord, "clash").counters.toxic).toBe(0);
    expect(b.dfn(body)).toBe(3);
    expect(effectiveKeywords(g.state, b.at(body, "clash").instanceId)).not.toContain("flight");
    b.turn();
    expect(b.dfn(body)).toBe(8);
    expect(effectiveKeywords(g.state, b.at(body, "clash").instanceId)).toContain("flight");
  },
);
it("ST4-003 grants Defeat before the source's counters leave play", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [lord, { card: sick, counters: { toxic: 3 } }], hand: [kill] },
    playerTwo: { clash: [body] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.play(kill, sick);
  settle(g);
  pickTarget(g, b.contender().instanceId);
  resolve(g, "yes");
  triggers(g);
  resolve(g, "2");
  triggers(g);
  expect(b.contender().counters.toxic).toBe(2);
  expect(a.zone(sick)).toBe("oblivion");
  expect(a.at(sick, "oblivion").counters).toEqual({});
});
it.each(["action", "clash", "empty"])(
  "ST4-004 reduces only current non-Harbingers after a Clash discard (%s)",
  (mode) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [warden, body], hand: [small] },
      playerTwo: { clash: [sick], hand: mode === "empty" ? [] : [kill, red] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attack(warden, b.contender());
    g.clashToDamage();
    triggers(g);
    if (mode !== "empty") {
      resolve(g, b.at(mode === "clash" ? red : kill, "hand").instanceId);
      triggers(g);
    }
    expect(a.dfn(warden)).toBe(4);
    expect(a.dfn(body)).toBe(mode === "clash" ? 6 : 8);
    expect(b.dfn(sick)).toBe(mode === "clash" ? 6 : 8);
    a.play(small);
    triggers(g);
    expect(a.dfn(small)).toBe(1);
  },
);
it("ST4-005 adds one counter on entry and one on defeat without triggering a two-counter placement", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: plague, health: 19, hand: [seed, kill], resource: resources },
    playerTwo: { clash: [body], hand: [white] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  for (const event of ["enter", "defeat"]) {
    if (event === "enter") a.play(seed);
    else a.play(kill, seed);
    settle(g);
    pickTarget(g, b.at(body, "clash").instanceId);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(b.at(body, "clash").counters.toxic).toBe(event === "enter" ? 1 : 2);
  }
  expect(b.handCount()).toBe(1);
});
