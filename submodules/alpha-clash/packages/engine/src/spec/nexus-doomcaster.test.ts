import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../index.ts";
import {
  staged,
  red,
  blue,
  white,
  select,
  resolve,
  roundTrip,
  triggers,
  settle,
  spent,
} from "./nexus-helpers.ts";
const doom = staged(144),
  city = staged(146),
  flames = staged(148),
  regal = staged(152),
  anz = staged(151),
  first = staged(156),
  bottom = staged(157),
  brutal = staged(158),
  unlock = staged(159),
  close = staged(160),
  fallen = staged(161),
  resist = staged(162),
  distract = staged(163),
  other = staged(109),
  wings = staged(100),
  passage = staged(135);
const kill = action({
  id: "defeat",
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
const sink = action({
  ...kill,
  id: "sink",
  name: "Sink",
  effects: [
    {
      type: "returnToDeckBottom",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const weak = clashCard({
  id: "weak",
  name: "Weak",
  affiliation: "alpha",
  colors: [],
  attack: 1,
  defense: 1,
  cost: { total: 1 },
});
const definitions = [...stagedCardData, kill, sink, weak];
const many = Array.from({ length: 10 }, () => red);
it.each([20, 21])(
  "144 observes Portal, distraction and the first bottom move at %i health",
  (health) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: doom,
        health,
        hand: [kill, sink],
        clashground: [city],
        deck: [red, white],
      },
      playerTwo: { clash: [hawk, weak], deck: [blue] },
    });
    const victim = g.playerTwo.at(hawk, "clash");
    g.playerOne.activate(g.playerOne.contender(), 1);
    settle(g);
    resolve(g, victim.instanceId);
    triggers(g);
    expect(g.state.portalOpen).toBe(true);
    expect(g.state.cards[victim.instanceId].distracted).toBe(true);
    expect(g.playerOne.activateFail(g.playerOne.contender(), 1)).toMatch(/once|already|used/i);
    g.playerOne.play(kill, victim);
    triggers(g);
    expect(g.state.deckOrder["player-two"].at(-1)).toBe(victim.instanceId);
    if (health === 20) {
      g = roundTrip(g);
      resolve(g, "yes");
      triggers(g);
    }
    expect(g.playerOne.handCount()).toBe(health === 20 ? 2 : 1);
    g.playerOne.play(sink, weak);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.handCount()).toBe(health === 20 ? 1 : 0);
  },
);
it("144 declining the first bottom still counts, and non-distracted cards use Oblivion", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: doom, health: 20, hand: [kill, sink, sink] },
    playerTwo: { clash: [hawk, weak, unlock] },
  });
  expect(g.playerOne.activateFail(g.playerOne.contender(), 1)).toMatch(/condition/i);
  g.playerOne.play(kill, hawk);
  triggers(g);
  expect(g.playerTwo.zone(hawk)).toBe("oblivion");
  g.playerOne.play(sink, weak);
  triggers(g);
  resolve(g, "no");
  g.playerOne.play(sink, unlock);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([20, 21])(
  "144 only the first attacker receives the Conquer bonus this clash (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: doom, health, clash: [hawk, weak], clashground: [city] },
    });
    for (const card of [hawk, weak]) {
      const id = g.playerOne.at(card, "clash").instanceId;
      g.playerOne.attack(card, g.playerTwo.contender());
      triggers(g);
      for (const key of ["breakthrough", "undisputed"] as const)
        expect(effectiveKeywords(g.state, id).includes(key)).toBe(card === hawk && health === 20);
      g.clashToDamage();
      triggers(g);
      expect(effectiveKeywords(g.state, id)).not.toContain("undisputed");
    }
  },
);
it("146 engages a friendly Weapon before drawing and only boosts armed cards", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [city],
      resource: [red, white],
      clash: [hawk],
      accessory: [wings],
      deck: [red, blue],
    },
    playerTwo: { clash: [weak] },
  });
  g.playerOne.attach(wings, hawk);
  triggers(g);
  const base = g.playerOne.atk(hawk);
  g.playerOne.play(city);
  triggers(g);
  select(g, wings.name);
  triggers(g);
  expect(g.playerOne.ready(wings)).toBe(false);
  expect(g.playerOne.atk(hawk)).toBe(base + 1);
  expect(g.playerTwo.atk(weak)).toBe(1);
  expect(g.state.drawnThisTurn["player-one"]).toBe(2);
  resolve(g, g.playerOne.hand(red).instanceId);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(1);
});
it.each([true, false])(
  "148 replaces a ground and protects each Contender only while they control Clash cards (enemy=%s)",
  (enemy) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [flames, kill],
        resource: many,
        clashground: enemy ? [] : [other],
        clash: [hawk],
        deck: [blue],
      },
      playerTwo: { clashground: enemy ? [other] : [], clash: [weak] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    const base = a.atk(hawk);
    a.play(flames);
    triggers(g);
    if (enemy) resolve(g, "yes");
    triggers(g);
    expect(a.handCount()).toBe(enemy ? 2 : 1);
    expect(a.atk(hawk)).toBe(base + 1);
    expect(b.atk(weak)).toBe(2);
    expect(effectiveKeywords(g.state, b.at(weak, "clash").instanceId)).toContain("close-combat");
    expect(a.attackFail(hawk, b.contender())).toMatch(/protected|attack/i);
    const id = b.at(weak, "clash").instanceId;
    a.play(kill, weak);
    triggers(g);
    expect(g.state.deckOrder["player-two"].at(-1)).toBe(id);
    a.attack(hawk, b.contender());
    g.clashToDamage();
    triggers(g);
  },
);
it.each([true, false])(
  "152 boosts its name including itself and gains Daunting only on an actual engage (%s)",
  (ready) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [regal, anz], clashground: [{ card: city, ready }] },
      playerTwo: { clash: [anz] },
    });
    const a = g.playerOne;
    expect(a.dfn(regal)).toBe(5);
    // Friendly Anzudak also receives +0/+1 from its own Conquer.
    expect(a.dfn(anz)).toBe(g.playerTwo.dfn(anz) + 2);
    a.activate(regal, 1, city);
    triggers(g);
    expect(a.ready(city)).toBe(false);
    const id = a.at(regal, "clash").instanceId;
    expect(effectiveKeywords(g.state, id).includes("daunting")).toBe(ready);
    a.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, id).includes("daunting")).toBe(ready);
    g.playerTwo.pass();
    g.playerTwo.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, id)).not.toContain("daunting");
  },
);
it("156 only affects the first Clashground played this turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [city, other], resource: [red, blue, blue, blue], clash: [first] },
    playerTwo: { clash: [{ card: weak, ready: false }, { card: hawk, ready: false }, unlock] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.play(city);
  settle(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "target") throw Error("Missing first engaged choice");
  expect(p.candidates).toHaveLength(2);
  resolve(g, b.at(weak, "clash").instanceId);
  triggers(g);
  expect(b.zone(weak)).toBe("deck");
  a.play(other);
  triggers(g);
  expect(b.zone(hawk)).toBe("clash");
});
it.each([
  [true, true],
  [true, false],
  [false, true],
])(
  "157 Challenge requires Conquer (%s) and adds damage only for a Clash card (%s)",
  (conquer, hit) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [bottom], clashground: conquer ? [city] : [] },
      playerTwo: { deck: [red, hit ? weak : other] },
    });
    const victim = g.state.deckOrder["player-two"].at(-1)!;
    const health = g.playerTwo.health();
    g.playerOne.attack(bottom, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    expect(g.state.cards[victim].zone).toBe(conquer ? "banished" : "deck");
    expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(1);
    expect(g.playerTwo.health()).toBe(health - 2 - (conquer && hit ? 2 : 0));
  },
);
it.each([true, false])("158 re-enters engaged only after a successful send (%s)", (conquer) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [kill] },
    playerTwo: { clash: [brutal], clashground: conquer ? [city] : [] },
  });
  const card = g.playerTwo.at(brutal, "clash");
  g.playerOne.play(kill, card);
  triggers(g);
  expect(g.playerTwo.zone(brutal)).toBe(conquer ? "clash" : "oblivion");
  if (conquer) {
    expect(g.playerTwo.zone(city)).toBe("oblivion");
    expect(g.playerTwo.ready(brutal)).toBe(false);
    expect(g.state.clashEnteredThisTurn["player-two"]).toBe(1);
  }
});

it("159 may ready on the first opposing attack, and never on the second", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [hawk, weak] },
    playerTwo: { clash: [{ card: unlock, ready: false }] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.attack(hawk, b.contender());
  b.activate(unlock, 1);
  triggers(g);
  expect(b.ready(unlock)).toBe(true);
  g.clashToDamage();
  triggers(g);
  a.attack(weak, b.contender());
  expect(b.activateFail(unlock, 1)).toMatch(/condition/i);
});
it.each([true, false])(
  "159 distracts a specific target and 160 checks current distraction (%s)",
  (chosen) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [close], hand: [unlock], resource: many, clashground: [city] },
      playerTwo: { clash: [weak, hawk] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.play(unlock);
    settle(g);
    resolve(g, b.at(chosen ? weak : hawk, "clash").instanceId);
    const victim = b.at(weak, "clash");
    expect(victim.distracted ?? false).toBe(chosen);
    expect(effectiveKeywords(g.state, a.at(close, "clash").instanceId)).toContain("close-combat");
    a.attack(close, victim);
    triggers(g);
    expect(a.atk(close)).toBe(chosen ? 5 : 3);
    expect(a.dfn(close)).toBe(chosen ? 5 : 3);
    g.clashToDamage();
    triggers(g);
    expect(a.atk(close)).toBe(3);
    expect(a.dfn(close)).toBe(3);
  },
);
it.each([true, false])(
  "161 opposing limit uses the current Clashground, Safeguard and Daunting update independently (%s)",
  (theirs) => {
    const ground = { clashground: [other] };
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [city, flames], resource: many, ...(theirs ? {} : ground) },
      playerTwo: { clash: [{ card: fallen, ready: theirs }], ...(theirs ? ground : {}) },
    });
    const id = g.playerTwo.at(fallen, "clash").instanceId;
    expect(effectiveKeywords(g.state, id).includes("safeguard")).toBe(theirs);
    expect(effectiveKeywords(g.state, id).includes("daunting")).toBe(!theirs);
    expect(g.playerOne.playFail(city)).toMatch(/cheaper/);
    expect(spent(g)).toHaveLength(0);
    g.playerOne.play(flames);
    triggers(g);
    if (theirs) resolve(g, "no");
    expect(g.playerOne.zone(flames)).toBe("clashground");
    expect(effectiveKeywords(g.state, id)).not.toContain("safeguard");
  },
);
it.each([false, true])(
  "162 Victory checks activation history even when the Portal started open (%s)",
  (activated) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen: true,
      playerOne: {
        hand: [flames],
        resource: [red, red, red],
        accessory: [{ card: passage, counters: { collection: 1 } }],
        clash: [resist],
      },
      playerTwo: { clash: [{ card: weak, ready: false }] },
    });
    const a = g.playerOne;
    if (activated) {
      a.activate(passage, 1);
      triggers(g);
    }
    a.attack(resist, g.playerTwo.at(weak, "clash"));
    g.clashToDamage();
    triggers(g);
    expect(g.state.nextReduction["player-one"]).toMatchObject([
      { amount: activated ? 2 : 1, color: "red" },
    ]);
    a.play(flames);
    triggers(g);
    expect(spent(g)).toHaveLength(activated ? 2 : 3);
    expect(g.state.nextReduction["player-one"]).toHaveLength(0);
  },
);
it("163 distracts for each friendly Clashground and grants Brutal only during Conquer", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [distract], hand: [city, other], resource: [red, blue, blue, blue] },
    playerTwo: { clash: [weak, hawk] },
  });
  const id = g.playerOne.at(distract, "clash").instanceId;
  expect(keywordValue(g.state, id, "brutal")).toBe(0);
  for (const [ground, victim] of [
    [city, weak],
    [other, hawk],
  ] as const) {
    const card = g.playerTwo.at(victim, "clash");
    g.playerOne.play(ground);
    settle(g);
    resolve(g, card.instanceId);
    triggers(g);
    expect(g.state.cards[card.instanceId].distracted).toBe(true);
    expect(keywordValue(g.state, id, "brutal")).toBe(2);
  }
});
