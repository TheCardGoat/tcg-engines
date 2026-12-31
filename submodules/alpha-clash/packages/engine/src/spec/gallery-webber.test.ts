import { it, expect } from "vite-plus/test";
import { action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { gallery, red, green, blue, black, triggers, roundTrip, resolve } from "./nexus-helpers.ts";
const webber = gallery("st3-001"),
  warcry = gallery("st3-006");
const hunter = clashCard({
  id: "hunter",
  name: "Hunter",
  affiliation: "alpha-hunter",
  attack: 2,
  defense: 6,
  colors: [],
  cost: { total: 0 },
});
const friend = clashCard({ ...hunter, id: "friend", name: "Friend", affiliation: "rogue" });
const foe = clashCard({ ...hunter, id: "foe", name: "Foe", affiliation: "alpha-hunter" });
const sword = (id: string, name: string) =>
  accessory({
    id,
    name,
    subtype: "weapon",
    attachCost: { black: 1 },
    colors: [],
    cost: { total: 0 },
    abilities: [],
  });
const blade = sword("blade", "Blade"),
  axe = sword("axe", "Axe"),
  arrow = sword("arrow", "Arrow");
const attach = action({
  id: "attach",
  name: "Attach",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "attach",
      weapon: {
        type: "card",
        controller: "friendly",
        zones: ["accessory"],
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
      },
      host: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
    },
  ],
});
const exhaust = action({
  ...attach,
  id: "exhaust",
  name: "Exhaust",
  effects: [
    {
      type: "exhaust",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, hunter, friend, foe, blade, axe, arrow, attach, exhaust];
it.each(["own", "decline", "draw"])(
  "ST3-001 watches its own Weapon on an opposing host (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: webber,
        clash: [hunter],
        hand: [attach],
        resource: [black],
        deck: [red],
        accessory: [blade],
      },
      playerTwo: { clash: [foe] },
    });
    if (mode === "own") g.playerOne.attach(blade, g.playerOne.at(hunter, "clash"));
    else g.playerOne.play(attach);
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne;
    if (mode !== "own") {
      resolve(g, mode === "draw" ? "yes" : "no");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(a.contender().ready).toBe(mode !== "draw");
    expect(a.dfn(a.contender())).toBe(mode === "own" ? 0 : 1);
    expect(a.handCount()).toBe(mode === "decline" ? 0 : 1);
    if (mode === "draw") expect(a.hand(red)).toBeTruthy();
  },
);
it.each([15, 16])("ST3-001 counts three attachments for friendly Alpha Hunters at %i", (health) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: webber,
      health,
      clash: [hunter, friend],
      accessory: [blade, axe, arrow],
      resource: [black, black],
      hand: [attach],
    },
    playerTwo: { clash: [foe] },
  });
  const a = g.playerOne;
  a.attach(blade, hunter);
  triggers(g);
  a.attach(axe, friend);
  triggers(g);
  expect(a.dfn(hunter)).toBe(6);
  a.play(attach);
  triggers(g);
  resolve(g, "no");
  triggers(g);
  expect(a.dfn(hunter)).toBe(health === 15 ? 7 : 6);
  expect(a.dfn(friend)).toBe(6);
  expect(g.playerTwo.dfn(foe)).toBe(6);
});
it("ST3-006 only draws for the first exhaustion of a friendly card by its controller", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: warcry,
      hand: [exhaust, exhaust, exhaust],
      clash: [hunter, friend],
      deck: [red, green, blue],
    },
    playerTwo: { clash: [foe] },
  });
  g.playerOne.play(exhaust, g.playerTwo.at(foe, "clash"));
  triggers(g);
  g = roundTrip(g);
  expect(g.playerOne.handCount()).toBe(2);
  g.playerOne.play(exhaust, hunter);
  triggers(g);
  expect(g.playerOne.hand(red)).toBeTruthy();
  g = roundTrip(g);
  g.playerOne.play(exhaust, friend);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(1);
});
it.each(["yes", "no"])(
  "ST3-006 can exhaust on attack and assign defense on a subsequent attack (%s)",
  (answer) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { contender: warcry, health: 15, clash: [hunter], deck: [green, red] },
    });
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    triggers(g);
    g = roundTrip(g);
    resolve(g, answer);
    triggers(g);
    expect(!!g.playerOne.contender().exhausted).toBe(answer === "yes");
    expect(g.playerOne.handCount()).toBe(answer === "yes" ? 1 : 0);
    g.clashToDamage();
    triggers(g);
    const a = g.playerOne,
      b = g.playerTwo,
      before = b.health();
    expect(a.dfn(hunter)).toBe(6);
    a.attack(hunter, b.contender());
    triggers(g);
    g.clashToDamage();
    triggers(g);
    expect(b.health()).toBe(before - (answer === "yes" ? 5 : 1));
  },
);

it.each([15, 16])(
  "ST3-006 grants defense only during opposing Clash Phases while exhausted at %i",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: warcry,
        health: health + 2,
        clash: [hunter],
        deck: [red, green, blue],
      },
      playerTwo: { clash: [foe], deck: [black, green] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attack(a.contender(), b.contender());
    triggers(g);
    resolve(g, "yes");
    triggers(g);
    g.clashToDamage();
    triggers(g);
    expect(a.dfn(hunter)).toBe(6);
    a.endTurn();
    triggers(g);
    b.pass();
    triggers(g);
    // Warcry took two damage from the defending Contender.
    expect(a.health()).toBe(health);
    expect(a.contender().exhausted).toBe(true);
    expect(a.dfn(hunter)).toBe(6);
    b.attack(foe, a.contender());
    triggers(g);
    expect(a.dfn(hunter)).toBe(health === 15 ? 7 : 6);
    g.clashToDamage();
    triggers(g);
    expect(a.dfn(hunter)).toBe(6);
  },
);
it("ST3-006 draws again on a new turn and ignores an opponent exhausting your card", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [foe], hand: [exhaust], deck: [red, green] },
    playerTwo: {
      contender: warcry,
      hand: [exhaust, exhaust],
      clash: [hunter, friend],
      deck: [red, blue, green, black, black],
    },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.play(exhaust, hunter);
  triggers(g);
  expect(b.handCount()).toBe(2);
  a.endTurn();
  triggers(g);
  b.pass();
  triggers(g);
  const first = b.handCount();
  b.play(exhaust, friend);
  triggers(g);
  expect(b.handCount()).toBe(first);
  b.endTurn();
  triggers(g);
  a.pass();
  triggers(g);
  a.endTurn();
  triggers(g);
  b.pass();
  triggers(g);
  const next = b.handCount();
  b.play(exhaust, hunter);
  triggers(g);
  expect(b.handCount()).toBe(next);
});
