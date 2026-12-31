import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const zhao = getCard("ac-ac6-188");
const moxie = getCard("ac-ac1-019");
const earth = clashCard({
  id: "zhao-earth",
  name: "Earth body",
  affiliation: "alpha",
  planet: "Earth",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
});
const weapon = accessory({
  id: "zhao-weapon",
  name: "Weapon",
  colors: [],
  cost: { total: 0 },
  subtype: "weapon",
  attachCost: {},
  abilities: [],
});
const relic = accessory({
  id: "zhao-relic",
  name: "Relic",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
  abilities: [],
});
const reset = action({
  id: "zhao-reset",
  name: "Return Zhao",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash"], nameIncludes: "Zhao Li" } },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each(["play", "set"] as const)(
  "Zhao entering after the first Accessory %s cannot reward the second",
  (first) => {
    const g = Spec.fromFixture({
      definitions: [earth, weapon],
      playerOne: { clash: [earth], hand: [zhao, weapon, moxie, moxie], resource: [zhao] },
    });
    if (first === "play") {
      g.playerOne.play(weapon);
      settle(g);
    } else g.playerOne.set(moxie);
    g.playerOne.play(zhao);
    settle(g);
    g.playerOne.set(moxie);
    expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(2);
    expect(g.dfn(g.playerOne.at(earth, "clash"))).toBe(8);
  },
);

it("Replaying Zhao does not reset the first-Accessory history", () => {
  const g = Spec.fromFixture({
    definitions: [earth, weapon, reset],
    playerOne: { clash: [zhao, earth], hand: [weapon, reset, moxie], resource: [zhao] },
  });
  g.playerOne.play(weapon);
  settle(g);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(3);
  g.playerOne.play(reset);
  settle(g);
  g.playerOne.play(zhao);
  settle(g);
  g.playerOne.set(moxie);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(3);
});

it.each(["play", "set"] as const)(
  "Zhao shares the first-Accessory limit between plays and sets, starting with %s",
  (first) => {
    const g = Spec.fromFixture({
      definitions: [earth, weapon],
      playerOne: { clash: [zhao, earth], hand: [weapon, moxie] },
    });
    if (first === "play") {
      g.playerOne.play(weapon);
      settle(g);
      g.playerOne.set(moxie);
    } else {
      g.playerOne.set(moxie);
      g.playerOne.play(weapon);
      settle(g);
    }
    expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(3);
    expect(g.dfn(g.playerOne.at(earth, "clash"))).toBe(9);
  },
);

it("A Relic neither triggers Zhao nor consumes the first non-Relic Accessory", () => {
  const g = Spec.fromFixture({
    definitions: [earth, relic, weapon],
    playerOne: { clash: [zhao, earth], hand: [relic, weapon] },
  });
  g.playerOne.play(relic);
  settle(g);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(2);
  g.playerOne.play(weapon);
  settle(g);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(3);
});

it("The first-Accessory history survives JSON persistence before Zhao enters", () => {
  const original = Spec.fromFixture({
    definitions: [earth, weapon],
    playerOne: { clash: [earth], hand: [zhao, weapon, moxie], resource: [zhao] },
  });
  original.playerOne.play(weapon);
  settle(original);
  const g = Spec.fromState(JSON.parse(JSON.stringify(original.state)));
  g.playerOne.play(zhao);
  settle(g);
  g.playerOne.set(moxie);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(2);
});

it("Zhao's bonus expires and the first-Accessory history resets on its next turn", () => {
  const g = Spec.fromFixture({
    definitions: [earth, weapon],
    playerOne: { clash: [zhao, earth], hand: [weapon, moxie], deck: [earth, earth] },
    playerTwo: { deck: [earth, earth] },
  });
  g.playerOne.play(weapon);
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(3);
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(2);
  g.playerOne.set(moxie);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(3);
});

it("Zhao's one-shot bonus does not affect later entrants or opposing Earth Clash cards", () => {
  const g = Spec.fromFixture({
    definitions: [earth, weapon],
    playerOne: { clash: [zhao], hand: [weapon, earth] },
    playerTwo: { clash: [earth] },
  });
  g.playerOne.play(weapon);
  settle(g);
  g.playerOne.play(earth);
  settle(g);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(2);
  expect(g.atk(g.playerTwo.at(earth, "clash"))).toBe(2);
});

it("Zhao does not reward the opponent's first Accessory", () => {
  const g = Spec.fromFixture({
    definitions: [earth, weapon],
    playerOne: { hand: [weapon] },
    playerTwo: { clash: [zhao, earth] },
  });
  g.playerOne.play(weapon);
  settle(g);
  expect(g.atk(g.playerTwo.at(earth, "clash"))).toBe(2);
});

it("Setting an Ambush Clash does not consume Zhao's first non-Relic Accessory", () => {
  const ambusher = getCard("ac-ac3-007");
  const g = Spec.fromFixture({
    definitions: [earth, weapon],
    playerOne: { clash: [zhao, earth], hand: [ambusher, weapon] },
  });
  g.playerOne.set(ambusher);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(2);
  g.playerOne.play(weapon);
  settle(g);
  expect(g.atk(g.playerOne.at(earth, "clash"))).toBe(3);
});

it.each([moxie, getCard("ac-ac3-007")])(
  "Zhao draws for a non-Ambush Trap activation only: $name",
  (trap) => {
    const g = Spec.fromFixture({
      definitions: [earth],
      portalOpen: true,
      playerOne: { hand: [earth] },
      playerTwo: {
        clash: [zhao],
        accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
        resource: [moxie, moxie],
        deck: [earth],
      },
    });
    g.playerOne.play(earth);
    g.playerTwo.respond(trap);
    settle(g);
    expect(g.playerTwo.handCount()).toBe(trap === moxie ? 1 : 0);
  },
);
