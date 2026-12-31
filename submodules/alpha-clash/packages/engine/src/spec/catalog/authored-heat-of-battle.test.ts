import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const heat = getCard("ac-ac3-113");
const hero: AcContenderCard = {
  id: "heat-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "heat-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const other: AcClashCard = { ...body, id: "heat-other", name: "Other" };
const resource: AcActionCard = {
  id: "heat-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const prevent: AcActionCard = {
  ...resource,
  id: "heat-prevent",
  name: "Prevent",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "grantProtection",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      damageType: "non-clash",
      duration: "endOfTurn",
    },
  ],
};
const barrier: AcActionCard = {
  ...prevent,
  id: "heat-barrier",
  name: "Barrier",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 1,
      damageType: "non-clash",
      duration: "endOfTurn",
    },
  ],
};
const bounce: AcActionCard = {
  ...prevent,
  id: "heat-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function game(defense = 10, red = true, opposingDefense = 10) {
  const b: AcClashCard = { ...body, defense },
    h: AcContenderCard = { ...hero, colors: red ? ["red"] : ["white"] };
  const opponent: AcClashCard = { ...other, defense: opposingDefense };
  const g = Spec.fromFixture({
    definitions: [b, opponent, h, resource, prevent, barrier, bounce],
    playerOne: {
      contender: h,
      clash: [b],
      hand: [heat],
      resource: [resource],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: h,
      clash: [opponent],
      hand: [prevent, barrier, bounce],
      deck: [resource, resource],
    },
  });
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  return g;
}
function play(g: Spec) {
  g.playerOne.play(heat, g.playerOne.at(body, "clash"), undefined, [
    g.playerTwo.at(other, "clash"),
  ]);
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("Heat of Battle deals two friendly and four opposing damage", () => {
  const g = game();
  play(g);
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(8);
  expect(g.playerTwo.dfn(other)).toBe(6);
  g.clashToDamage();
  g.playerOne.endTurn();
  expect(g.playerOne.dfn(body)).toBe(10);
  expect(g.playerTwo.dfn(other)).toBe(10);
});
it("full prevention of the friendly hit stops the opposing hit", () => {
  const g = game();
  play(g);
  g.playerTwo.respond(prevent, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(10);
  expect(g.playerTwo.dfn(other)).toBe(10);
});
it("partial prevention still permits the opposing hit", () => {
  const g = game();
  play(g);
  g.playerTwo.respond(barrier, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(9);
  expect(g.playerTwo.dfn(other)).toBe(6);
});
it("defeating the friendly Clash still permits the opposing hit", () => {
  const g = game(1, true, 3);
  play(g);
  settle(g);
  expect(g.playerOne.zone(body)).toBe("oblivion");
  expect(g.playerTwo.zone(other)).toBe("oblivion");
});
it("a friendly target that leaves before resolution stops both hits", () => {
  const g = game();
  play(g);
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.zone(body)).toBe("hand");
  expect(g.playerTwo.dfn(other)).toBe(10);
});
it("an opposing target that leaves does not stop the earlier friendly hit", () => {
  const g = game();
  play(g);
  g.playerTwo.respond(bounce, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(8);
  expect(g.playerTwo.zone(other)).toBe("hand");
});
it("a copied Heat of Battle response retains both declared targets", () => {
  const original = game();
  play(original);
  const g = Spec.fromState(structuredClone(original.state));
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(8);
  expect(g.playerTwo.dfn(other)).toBe(6);
  expect(original.playerOne.dfn(body)).toBe(10);
});
it("Heat of Battle requires its red Contender before payment", () => {
  const g = game(10, false),
    before = structuredClone(g.state);
  expect(
    g.playerOne.playFail(heat, g.playerOne.at(body, "clash"), undefined, [
      g.playerTwo.at(other, "clash"),
    ]),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("both Heat of Battle targets must be declared before payment", () => {
  const g = game(),
    before = structuredClone(g.state);
  expect(g.playerOne.playFail(heat, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(
    g.playerOne.playFail(heat, g.playerOne.at(body, "clash"), undefined, [
      g.playerOne.at(body, "clash"),
    ]),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
