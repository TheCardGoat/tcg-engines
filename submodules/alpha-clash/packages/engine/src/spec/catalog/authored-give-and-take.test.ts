import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const action = getCard("ac-ac5-057");
const green: AcActionCard = {
  id: "give-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const first: AcActionCard = { ...green, id: "give-first", name: "First" };
const second: AcActionCard = { ...green, id: "give-second", name: "Second" };
const drawnOne: AcActionCard = { ...green, id: "give-drawn-one", name: "Drawn One" };
const drawnTwo: AcActionCard = { ...green, id: "give-drawn-two", name: "Drawn Two" };
const enemyOne: AcActionCard = { ...green, id: "give-enemy-one", name: "Enemy One" };
const enemyTwo: AcActionCard = { ...green, id: "give-enemy-two", name: "Enemy Two" };
const negate: AcActionCard = {
  ...green,
  id: "give-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(
  ownHand = 2,
  enemyHand = 2,
  ownDeck = 3,
  enemyDeck = 3,
  resources = 2,
  counter = false,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [green, first, second, drawnOne, drawnTwo, enemyOne, enemyTwo, negate],
    playerOne: {
      hand: [action, ...[first, second].slice(0, ownHand)],
      resource: Array.from({ length: resources }, () => green),
      deck: [drawnOne, drawnTwo, green].slice(0, ownDeck),
    },
    playerTwo: {
      hand: [...[enemyOne, enemyTwo].slice(0, enemyHand), ...(counter ? [negate] : [])],
      deck: Array.from({ length: enemyDeck }, () => green),
    },
  });
}
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec) {
  g.playerOne.play(action);
  settle(g);
}
function choose(g: Spec, card: string) {
  const c = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: card });
  settle(g);
}
function finishOwn(g: Spec, draw = false) {
  for (const definition of draw ? [drawnOne, drawnTwo] : [first, second]) {
    if (!g.state.pendingChoices.length) break;
    choose(g, g.playerOne.at(definition, "hand").instanceId);
  }
}
function finishEnemy(g: Spec) {
  if (g.state.pendingChoices.length) choose(g, g.playerTwo.at(enemyTwo, "hand").instanceId);
}
it("draws two before the caster's first discard and lets each player choose", () => {
  const g = fixture();
  play(g);
  expect(g.playerOne.at(drawnOne, "hand")).toBeDefined();
  expect(g.playerOne.at(drawnTwo, "hand")).toBeDefined();
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
  finishOwn(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  expect(g.state.drawnThisTurn["player-two"]).toBe(0);
  finishEnemy(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.handCount()).toBe(2);
  expect(g.playerOne.at(first, "oblivion")).toBeDefined();
  expect(g.playerOne.at(second, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(enemyTwo, "oblivion")).toBeDefined();
  expect(g.state.drawnThisTurn).toEqual({ "player-one": 2, "player-two": 1 });
  expect(g.state.discardedThisTurn).toEqual({ "player-one": 2, "player-two": 1 });
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
});
it("the caster may discard the cards just drawn", () => {
  const g = fixture();
  play(g);
  finishOwn(g, true);
  finishEnemy(g);
  expect(g.playerOne.at(drawnOne, "oblivion")).toBeDefined();
  expect(g.playerOne.at(drawnTwo, "oblivion")).toBeDefined();
  expect(g.playerOne.at(first, "hand")).toBeDefined();
  expect(g.playerOne.at(second, "hand")).toBeDefined();
});
it("an empty opponent hand neither discards nor draws", () => {
  const g = fixture(2, 0);
  play(g);
  finishOwn(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.drawnThisTurn["player-two"]).toBe(0);
  expect(g.state.discardedThisTurn["player-two"]).toBe(0);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("a sole opponent hand card is discarded and replaced by one draw", () => {
  const g = fixture(2, 1);
  play(g);
  finishOwn(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(enemyOne, "oblivion")).toBeDefined();
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.state.drawnThisTurn["player-two"]).toBe(1);
});
it("a caster who had no other hand cards still discards both new draws", () => {
  const g = fixture(0);
  play(g);
  choose(g, g.playerOne.at(drawnOne, "hand").instanceId);
  finishEnemy(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerOne.at(drawnTwo, "oblivion")).toBeDefined();
  expect(g.state.discardedThisTurn["player-one"]).toBe(2);
});
for (const step of [0, 1, 2])
  it(`preserves the discard sequence through saved state at step ${step}`, () => {
    const g = fixture();
    play(g);
    if (step > 0) choose(g, g.playerOne.at(first, "hand").instanceId);
    if (step > 1) choose(g, g.playerOne.at(second, "hand").instanceId);
    const resumed = Spec.fromState(structuredClone(g.state));
    while (resumed.state.pendingChoices.length) {
      const c = resumed.state.pendingChoices[0]!;
      if (c.kind !== "target") throw new Error("Expected discard target");
      choose(resumed, c.candidates[0]!);
    }
    expect(resumed.state.drawnThisTurn).toEqual({ "player-one": 2, "player-two": 1 });
    expect(resumed.state.discardedThisTurn).toEqual({ "player-one": 2, "player-two": 1 });
    expect(resumed.playerOne.at(action, "oblivion")).toBeDefined();
  });
it("rejects the wrong player, another player's card, and a repeated discarded card", () => {
  const g = fixture();
  play(g);
  const c = g.state.pendingChoices[0]!;
  const own = g.playerOne.at(first, "hand").instanceId;
  const enemy = g.playerTwo.at(enemyOne, "hand").instanceId;
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: own }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: enemy }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  choose(g, own);
  const next = g.state.pendingChoices[0]!;
  const snapshot = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: next.playerId, choiceId: next.id, optionId: own }),
  ).toBeTruthy();
  expect(g.state).toEqual(snapshot);
});
for (const deck of [0, 1])
  it(`fails the mandatory draw with only ${deck} cards and stops before discards`, () => {
    const g = fixture(2, 2, deck);
    play(g);
    expect(g.state.phase.name).toBe("complete");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.state.discardedThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
    expect(g.state.drawnThisTurn["player-two"]).toBe(0);
  });
it("the opponent loses if its successful discard requires an empty-deck draw", () => {
  const g = fixture(2, 2, 3, 0);
  play(g);
  finishOwn(g);
  finishEnemy(g);
  expect(g.state.phase.name).toBe("complete");
  expect(g.state.discardedThisTurn["player-two"]).toBe(1);
});
it("an empty opponent hand does not try to draw from its empty deck", () => {
  const g = fixture(2, 0, 3, 0);
  play(g);
  finishOwn(g);
  expect(g.state.phase.name).not.toBe("complete");
  expect(g.state.drawnThisTurn["player-two"]).toBe(0);
});
it("negation prevents all draws and discards", () => {
  const g = fixture(2, 2, 3, 3, 2, true);
  g.playerOne.play(action);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.drawnThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
  expect(g.state.discardedThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
});
it("rejects failed payment before changing either hand", () => {
  const g = fixture(2, 2, 3, 3, 1);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(action)).toBeTruthy();
  expect(g.state).toEqual(before);
});
