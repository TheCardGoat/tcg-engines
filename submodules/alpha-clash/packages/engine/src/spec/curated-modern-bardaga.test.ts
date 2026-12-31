import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { validateDeck } from "../state.ts";
import { HUNTERS_DECK, Spec } from "../testing/index.ts";
const modern = getCard("ac-ac7-143");
const war = getCard("ac-ac2-098");
const red = getCard("ac-ac2-112");
const body = clashCard({
  id: "modern-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 4,
});
const bounce = action({
  id: "modern-bounce",
  name: "Bounce target",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
});
function setup(harbinger = true) {
  return Spec.fromFixture({
    definitions: [body, bounce],
    playerOne: {
      ...(harbinger ? { contender: war } : {}),
      hand: [modern],
      clash: [body],
      resource: [red, red],
      deck: [red],
    },
    playerTwo: { hand: [bounce], deck: [red] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash");
}
it("Modern Bardaga cancels token creation when its sole declared target leaves before entry", () => {
  const g = setup();
  g.playerOne.play(modern, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.zone(modern)).toBe("clashground");
  expect(g.playerOne.zone(body)).toBe("hand");
  expect(tokens(g)).toHaveLength(0);
});
it.each([true, false])(
  "Modern Bardaga's legal Enter applies the buff and checks Harbinger = %s",
  (harbinger) => {
    const g = setup(harbinger);
    g.playerOne.playAndResolve(modern, g.playerOne.at(body, "clash"));
    settle(g);
    expect(g.playerOne.atk(body)).toBe(3);
    expect(tokens(g)).toHaveLength(harbinger ? 2 : 0);
    for (const c of tokens(g)) {
      expect(g.state.definitions[c.definitionId]).toMatchObject({
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      });
      expect(g.dfn(c)).toBe(2);
    }
    g.playerOne.endTurn();
    settle(g);
    expect(g.playerOne.atk(body)).toBe(2);
  },
);
it("Modern Bardaga can enter without targets but its entire Enter trigger is removed (603.3d)", () => {
  const g = Spec.fromFixture({
    playerOne: { contender: war, hand: [modern], resource: [red, red] },
  });
  g.playerOne.playAndResolve(modern);
  settle(g);
  expect(g.playerOne.zone(modern)).toBe("clashground");
  expect(tokens(g)).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Modern Bardaga cancels its whole paragraph when an earlier Enter observer removes its declared target", () => {
  const leaving = clashCard({
    ...body,
    affiliation: "alpha",
    id: "modern-leaving",
    abilities: [
      {
        kind: "triggered",
        text: "Return before the bonus",
        trigger: { event: "enterPlay" },
        observer: { controller: "any", cardTypes: ["clashground"] },
        effects: [{ type: "returnToHand", target: { type: "self" } }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [leaving],
    playerOne: { contender: war, clash: [leaving], hand: [modern], resource: [red, red] },
  });
  g.playerOne.play(modern);
  settle(g);
  const order = g.state.pendingChoices[0];
  if (order?.kind !== "modal" || !order.triggerOrder) throw Error("Expected trigger order");
  const first = order.options.find((o) => o.label.includes("Return before the bonus"));
  if (!first) throw Error("Missing return");
  g.run({
    type: "resolveChoice",
    playerId: order.playerId,
    choiceId: order.id,
    optionId: first.id,
  });
  const target = g.state.pendingChoices[0];
  if (!target) throw Error("Expected target declaration");
  g.run({
    type: "resolveChoice",
    playerId: target.playerId,
    choiceId: target.id,
    optionId: g.playerOne.at(leaving, "clash").instanceId,
  });
  settle(g);
  expect(g.playerOne.zone(leaving)).toBe("hand");
  expect(tokens(g)).toHaveLength(0);
});
it("Modern Bardaga buffs both players' exact-name Clash tokens, not ordinary cards or other tokens, and stops on leaving", () => {
  const ordinary = clashCard({
    ...body,
    affiliation: "alpha",
    id: "modern-ordinary",
    name: "War Minion",
  });
  const make = action({
    id: "modern-makers",
    name: "Token makers",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "createTokens",
        controller: "any",
        amount: 1,
        token: { name: "War Minion", cardType: "clash", attack: 1, defense: 1 },
      },
      {
        type: "createTokens",
        controller: "any",
        amount: 1,
        token: { name: "Eternal Dragon", cardType: "clash", attack: 1, defense: 1 },
      },
    ],
  });
  const remove = action({
    id: "modern-remove",
    name: "Remove ground",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [{ type: "returnToHand", target: { type: "card", zones: ["clashground"] } }],
  });
  const g = Spec.fromFixture({
    definitions: [ordinary, make, remove],
    playerOne: { clashground: [modern], clash: [ordinary], hand: [make, remove] },
  });
  g.playerOne.playAndResolve(make);
  expect(g.playerOne.dfn(ordinary)).toBe(4);
  for (const c of tokens(g))
    expect(g.dfn(c)).toBe(g.state.definitions[c.definitionId].name === "War Minion" ? 2 : 1);
  g.playerOne.playAndResolve(remove);
  for (const c of tokens(g)) expect(g.dfn(c)).toBe(1);
});

it.each([true, false])(
  "Modern Bardaga enforces its planet restriction in main deck and sideboard (sideboard = %s)",
  (sideboard) => {
    const deckIds = HUNTERS_DECK.map((c) => c.id);
    const deck = sideboard
      ? { deckIds, sideboardIds: [modern.id] }
      : { deckIds: [modern.id, ...deckIds.slice(1)] };
    expect(validateDeck({ contenderId: war.id, ...deck })).toBeNull();
    expect(validateDeck({ contenderId: "ac-ac1-096", ...deck })).toContain(
      "deck-building restriction",
    );
  },
);
