import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const surge = getCard("ac-ac3-131");
const hero: AcContenderCard = {
  id: "surge-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "surge-body",
  name: "Body",
  cardType: "clash",
  colors: ["red"],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const ambush: AcClashCard = {
  ...body,
  id: "surge-ambush",
  name: "Ambush",
  keywords: ["ambush"],
  ambushCost: { default: { total: 0 } },
  counterTags: ["counter-attack"],
};
const basic: AcActionCard = {
  id: "surge-basic",
  name: "Basic",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...basic,
  id: "surge-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const control: AcActionCard = {
  ...bounce,
  id: "surge-control",
  name: "Control",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const tokens: AcActionCard = {
  ...bounce,
  id: "surge-tokens",
  name: "Tokens",
  effects: [
    {
      type: "createTokens",
      controller: "opponent",
      amount: 1,
      token: {
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      },
    },
  ],
};
const negate: AcActionCard = {
  ...bounce,
  id: "surge-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function game(count = 2, resources = 2, setOnTurn = 1) {
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, body, ambush, basic, bounce, control, tokens, negate],
    playerOne: { contender: hero, clash: [body], hand: [basic, bounce, control, tokens, negate] },
    playerTwo: {
      contender: hero,
      clash: Array.from({ length: count }, (_, index) => ({ card: body, ready: index === 0 })),
      hand: [body],
      oblivion: [body],
      accessory: [
        { card: surge, faceDown: true, setOnTurn },
        { card: ambush, faceDown: true, setOnTurn: 1 },
      ],
      resource: Array.from({ length: resources }, () => body),
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.attack(body, g.playerTwo.contender());
}
it.each(["friendly", "opponent"] as const)(
  "Fiery Surge damages a %s Clash target by its controller's current Clash count",
  (side) => {
    const g = game();
    const target = (side === "friendly" ? g.playerTwo : g.playerOne).at(body, "clash");
    start(g);
    g.playerTwo.respond(surge, target);
    settle(g);
    expect(target.phaseDamage).toBe(2);
    expect(g.dfn(target)).toBe(18);
    expect(g.state.nonClashDamageDealtByPlayer["player-two"]).toBe(2);
  },
);
it("The count excludes hand, resource, Oblivion, and set Ambush cards", () => {
  const g = game();
  const target = g.playerOne.at(body, "clash");
  start(g);
  g.playerTwo.respond(surge, target);
  settle(g);
  expect(target.phaseDamage).toBe(2);
});
it("Zero friendly Clash cards allows activation but deals no damage", () => {
  const g = game(0);
  const target = g.playerOne.at(body, "clash");
  start(g);
  g.playerTwo.respond(surge, target);
  settle(g);
  expect(target.phaseDamage).toBe(0);
  expect(g.state.nonClashDamageDealtByPlayer["player-two"]).toBe(0);
});
it.each(["bounce", "control"])("A %s response lowers Fiery Surge's live count", (response) => {
  const g = game();
  const target = g.playerOne.at(body, "clash"),
    victim = g.playerTwo.at(body, "clash");
  start(g);
  g.playerTwo.respond(surge, target);
  g.playerOne.respond(response === "bounce" ? bounce : control, victim);
  settle(g);
  expect(target.phaseDamage).toBe(1);
});
it("A token created in response increases the live count", () => {
  const g = game();
  const target = g.playerOne.at(body, "clash");
  start(g);
  g.playerTwo.respond(surge, target);
  g.playerOne.respond(tokens);
  settle(g);
  expect(target.phaseDamage).toBe(3);
});
it("Removing the declared target fizzles without selecting another Clash", () => {
  const g = game();
  const target = g.playerOne.at(body, "clash");
  start(g);
  g.playerTwo.respond(surge, target);
  g.playerOne.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
});
it("Negating the Trap deals no damage", () => {
  const g = game();
  const target = g.playerOne.at(body, "clash");
  start(g);
  g.playerTwo.respond(surge, target);
  g.playerOne.respond(negate);
  settle(g);
  expect(target.phaseDamage).toBe(0);
});
it("Saved Standby preserves the target and still reads the live count", () => {
  const g = game();
  const target = g.playerOne.at(body, "clash");
  start(g);
  g.playerTwo.respond(surge, target);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.cards[target.instanceId].phaseDamage).toBe(2);
  expect(target.phaseDamage).toBe(0);
});
it.each(["contender", "hand", "missing", "cost", "same turn", "window"])(
  "Fiery Surge rejects %s without mutation",
  (invalid) => {
    const g = game(2, invalid === "cost" ? 1 : 2, invalid === "same turn" ? 2 : 1);
    if (invalid === "window") g.playerOne.play(basic);
    else start(g);
    const target =
      invalid === "contender"
        ? g.playerOne.contender()
        : invalid === "hand"
          ? g.playerTwo.at(body, "hand")
          : invalid === "missing"
            ? undefined
            : g.playerOne.at(body, "clash");
    const before = structuredClone(g.state);
    g.playerTwo.respondFail(surge, target);
    expect(g.state).toEqual(before);
  },
);
