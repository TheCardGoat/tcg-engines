import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { staged, white, red, roundTrip, triggers } from "./nexus-helpers.ts";
const stop = staged(174),
  arrow = staged(197),
  city = staged(146);
const attacker = clashCard({
  id: "attacker",
  name: "Attacker",
  cost: { total: 1 },
  colors: [],
  attack: 4,
  defense: 6,
  affiliation: "alpha",
});
const small = clashCard({
  ...attacker,
  id: "small",
  name: "Small",
  attack: 1,
  defense: 1,
  affiliation: "alpha",
});
const defender = clashCard({
  ...attacker,
  id: "guard",
  name: "Guest",
  attack: 2,
  defense: 10,
  affiliation: "alpha",
});
const kill = action({
  id: "kill",
  name: "Kill",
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
const definitions = [...stagedCardData, kill, attacker, defender, small];
it.each([
  [true, true],
  [false, true],
  [true, false],
  [false, false],
])(
  "174 checks actual damage after the barrier and tracks only the declared attacker (Portal=%s, Conquer=%s)",
  (open, conquer) => {
    let g = Spec.fromFixture({
      definitions,
      portalOpen: open,
      playerOne: { clash: [attacker, hawk] },
      playerTwo: {
        clash: [{ card: defender, ready: false }],
        clashground: conquer ? [city] : [],
        accessory: [{ card: stop, faceDown: true, setOnTurn: 1 }],
        resource: [red, red, red],
      },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    const card = a.at(attacker, "clash");
    a.attack(card, b.at(defender, "clash"));
    expect(b.respondFail(stop, a.at(hawk, "clash"))).toMatch(/target/);
    b.respond(stop, card);
    triggers(g);
    expect(b.instances(red).filter((c) => c.zone === "resource" && !c.ready)).toHaveLength(
      conquer ? 2 : 3,
    );
    expect(g.state.sharedDamageBarriers).toMatchObject([
      { dealer: { cardId: card.instanceId }, remaining: open ? 4 : 2 },
    ]);
    g = roundTrip(g);
    g.clashToDamage();
    triggers(g);
    expect(g.state.sharedDamageBarriers).toHaveLength(0);
    expect(g.state.cards[card.instanceId].zone).toBe(open ? "deck" : "clash");
    if (open) expect(g.state.deckOrder["player-one"].at(-1)).toBe(card.instanceId);
    expect(g.state.damageDealtBySourceThisTurn[g.playerTwo.at(defender, "clash").instanceId]).toBe(
      2,
    );
    expect(g.state.damageDealtBySourceThisTurn[card.instanceId] ?? 0).toBe(open ? 0 : 2);
  },
);
it("197 only an actual defeat in a clash enables an engaged resource entry and the Arrow is banished", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [small], hand: [arrow, kill], resource: [white], oblivion: [hawk] },
    playerTwo: { clash: [{ card: attacker, ready: false }] },
  });
  const a = g.playerOne;
  expect(a.playFail(arrow, a.at(hawk, "oblivion"))).toMatch(/target/);
  a.attack(small, g.playerTwo.at(attacker, "clash"));
  g.clashToDamage();
  triggers(g);
  const victim = a.at(small, "oblivion").instanceId;
  g = roundTrip(g);
  g.playerOne.play(arrow, g.state.cards[victim]);
  triggers(g);
  expect(g.state.cards[victim]).toMatchObject({ zone: "resource", ready: false });
  expect(g.playerOne.zone(arrow)).toBe("banished");
});
it("197 neither a Primary Phase defeat nor a past turn opens a target", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [small, hawk], hand: [arrow, kill], resource: [white] },
    playerTwo: { clash: [{ card: attacker, ready: false }] },
  });
  const a = g.playerOne;
  a.play(kill, hawk);
  triggers(g);
  expect(a.playFail(arrow, a.at(hawk, "oblivion"))).toMatch(/target/);
  a.attack(small, g.playerTwo.at(attacker, "clash"));
  g.clashToDamage();
  triggers(g);
  a.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  triggers(g);
  a.pass();
  expect(a.playFail(arrow, a.at(small, "oblivion"))).toMatch(/target/);
});
