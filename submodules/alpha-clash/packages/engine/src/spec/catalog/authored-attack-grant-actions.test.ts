import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const firing = getCard("ac-ac3-025"),
  expedition = getCard("ac-ac3-051");
const hero: AcContenderCard = {
  id: "attack-grant-hero",
  name: "Magnate, Fixture",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
};
const hunter: AcClashCard = {
  id: "attack-grant-hunter",
  name: "Hunter",
  cardType: "clash",
  colors: [],
  affiliation: "alpha-hunter",
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const second: AcClashCard = { ...hunter, id: "attack-grant-second", name: "Second Hunter" };
const other: AcClashCard = {
  ...hunter,
  id: "attack-grant-other",
  name: "Other",
  affiliation: "alpha",
};
const resource: AcActionCard = {
  id: "attack-grant-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
function game(
  card = firing,
  deck: readonly AcCardDefinition[] = [resource, resource],
  contender = hero,
) {
  return Spec.fromFixture({
    definitions: [contender, hunter, second, other, resource],
    playerOne: {
      contender,
      clash: [hunter, second, other],
      hand: [card],
      resource: [resource],
      deck,
    },
    playerTwo: { contender: hero, clash: [other, hunter], deck: [resource, resource] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it("Firing on all Cylinders grants the Attack trigger to both declared hunters", () => {
  const g = game();
  g.playerOne.playAndResolve(firing, g.playerOne.at(hunter, "clash"), undefined, [
    g.playerOne.at(second, "clash"),
  ]);
  for (const attacker of [hunter, second]) {
    g.playerOne.attack(attacker, g.playerTwo.contender());
    settle(g);
    answer(g, g.playerTwo.at(other, "clash").instanceId);
    expect(g.playerTwo.dfn(other)).toBe(9);
    g.clashToDamage();
  }
});
it("zero declared hunters grants nothing", () => {
  const g = game();
  g.playerOne.playAndResolve(firing);
  g.playerOne.attack(hunter, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a single declared hunter can use the granted trigger on a friendly Clash", () => {
  const g = game();
  g.playerOne.playAndResolve(firing, g.playerOne.at(hunter, "clash"));
  g.playerOne.attack(hunter, g.playerTwo.contender());
  settle(g);
  answer(g, g.playerOne.at(other, "clash").instanceId);
  expect(g.playerOne.dfn(other)).toBe(9);
});
it("Firing on all Cylinders does not grant the trigger to an unchosen hunter", () => {
  const g = game();
  g.playerOne.playAndResolve(firing, g.playerOne.at(hunter, "clash"));
  g.playerOne.attack(second, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Firing on all Cylinders validates affiliation, controller, distinctness, and maximum count", () => {
  const g = game(),
    before = structuredClone(g.state);
  for (const target of [
    g.playerOne.at(other, "clash"),
    g.playerTwo.at(hunter, "clash"),
    g.playerOne.contender(),
  ]) {
    expect(g.playerOne.playFail(firing, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
  expect(
    g.playerOne.playFail(firing, g.playerOne.at(hunter, "clash"), undefined, [
      g.playerOne.at(hunter, "clash"),
    ]),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(
    g.playerOne.playFail(firing, g.playerOne.at(hunter, "clash"), undefined, [
      g.playerOne.at(second, "clash"),
      g.playerOne.at(other, "clash"),
    ]),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the granted Attack trigger expires at turn end", () => {
  const g = game();
  g.playerOne.playAndResolve(firing, g.playerOne.at(hunter, "clash"));
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(hunter, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a copied firing grant still offers its Attack target choice", () => {
  const original = game();
  original.playerOne.playAndResolve(firing, original.playerOne.at(hunter, "clash"));
  const g = Spec.fromState(structuredClone(original.state));
  g.playerOne.attack(hunter, g.playerTwo.contender());
  settle(g);
  answer(g, g.playerTwo.at(other, "clash").instanceId);
  expect(g.playerTwo.dfn(other)).toBe(9);
  expect(original.playerTwo.dfn(other)).toBe(10);
});
it("Evil Expedition takes a revealed Action from the recipient's deck", () => {
  const g = game(expedition),
    before = g.playerOne.handCount();
  g.playerOne.playAndResolve(expedition, g.playerOne.contender());
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["yes", "no"])("Evil Expedition handles a non-Action bottom choice=%s", (choice) => {
  const g = game(expedition, [other, resource]);
  g.playerOne.playAndResolve(expedition, g.playerOne.contender());
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  settle(g);
  answer(g, choice);
  expect(g.state.cards[g.state.deckOrder["player-one"][0]].definitionId).toBe(
    choice === "yes" ? resource.id : other.id,
  );
  expect(g.playerOne.handCount()).toBe(0);
});
it("Evil Expedition offers no bottom choice for an empty deck", () => {
  const g = game(expedition, []);
  g.playerOne.playAndResolve(expedition, g.playerOne.contender());
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Evil Expedition rejects opposing and non-Contender targets before payment", () => {
  const g = game(expedition),
    before = structuredClone(g.state);
  for (const target of [g.playerTwo.contender(), g.playerOne.at(hunter, "clash")]) {
    expect(g.playerOne.playFail(expedition, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
  expect(g.playerOne.playFail(expedition)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Evil Expedition rejects a friendly Contender whose name is not Magnate", () => {
  const g = game(expedition, [resource], { ...hero, name: "Other Hero" }),
    before = structuredClone(g.state);
  expect(g.playerOne.playFail(expedition, g.playerOne.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Evil Expedition expires before the recipient's next turn", () => {
  const g = game(expedition);
  g.playerOne.playAndResolve(expedition, g.playerOne.contender());
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  const before = g.playerOne.handCount();
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.handCount()).toBe(before);
});
it("a copied Expedition bottom choice retains the revealed card", () => {
  const original = game(expedition, [other, resource]);
  original.playerOne.playAndResolve(expedition, original.playerOne.contender());
  original.playerOne.attack(original.playerOne.contender(), original.playerTwo.contender());
  settle(original);
  const g = Spec.fromState(structuredClone(original.state));
  answer(g, "yes");
  expect(g.state.cards[g.state.deckOrder["player-one"][0]].definitionId).toBe(resource.id);
  expect(original.state.cards[original.state.deckOrder["player-one"][0]].definitionId).toBe(
    other.id,
  );
});
