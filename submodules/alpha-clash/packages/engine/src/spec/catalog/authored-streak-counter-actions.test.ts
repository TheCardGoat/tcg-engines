import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const assemble = getCard("ac-ac1-086");
const duo = getCard("ac-ac1-087");
const hero: AcContenderCard = {
  id: "streak-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const haven: AcClashCard = {
  id: "streak-haven",
  name: "Haven, Test",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 9,
};
const other: AcClashCard = { ...haven, id: "streak-other", name: "Other" };
const resource: AcActionCard = {
  id: "streak-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const seed: AcActionCard = {
  ...resource,
  id: "streak-seed",
  name: "Seed",
  effects: [
    {
      type: "addCounters",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      counter: "streak",
      amount: 5,
    },
  ],
};
const remove: AcActionCard = {
  ...resource,
  id: "streak-remove",
  name: "Remove",
  subtype: "clash-buff",
  effects: [
    {
      type: "addCounters",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      counter: "streak",
      amount: -4,
    },
  ],
};
const bounce: AcActionCard = {
  ...remove,
  id: "streak-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "streak-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const cancel: AcActionCard = {
  ...remove,
  id: "streak-cancel",
  name: "Cancel",
  effects: [{ type: "negateAttack" }],
};
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function trap() {
  const game = Spec.fromFixture({
    definitions: [hero, resource, haven, other, seed, remove, bounce, negate, cancel],
    playerOne: { contender: hero, clash: [other], hand: [seed, remove, bounce, negate, cancel] },
    playerTwo: {
      contender: hero,
      clash: [haven],
      accessory: [{ card: assemble, faceDown: true, setOnTurn: 1 }],
      resource: [resource, resource],
    },
  });
  game.playerOne.play(seed, game.playerTwo.at(haven, "clash"));
  settle(game);
  game.playerOne.attack(other, game.playerTwo.contender());
  return game;
}
function activate(game: Spec) {
  game.playerTwo.respond(assemble, game.playerTwo.at(haven, "clash"));
  settle(game);
}
it("Assemble adds two counters and removes exactly two after an uninvolved target's clash", () => {
  const game = trap();
  activate(game);
  expect(game.playerTwo.at(haven, "clash").counters.streak).toBe(7);
  game.clashToDamage();
  expect(game.playerTwo.at(haven, "clash").counters.streak).toBe(5);
  expect(game.playerTwo.at(haven, "clash").removeCountersAfterClash).toBeUndefined();
});
it("Assemble's scheduled removal survives a copied match", () => {
  const original = trap();
  activate(original);
  const game = Spec.fromState(structuredClone(original.state));
  game.clashToDamage();
  expect(game.playerTwo.at(haven, "clash").counters.streak).toBe(5);
  expect(original.playerTwo.at(haven, "clash").counters.streak).toBe(7);
});
it("Assemble removes interchangeable counters even when counters were spent during the clash", () => {
  const game = trap();
  activate(game);
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(remove, game.playerTwo.at(haven, "clash"));
  expect(game.playerTwo.at(haven, "clash").counters.streak).toBe(3);
  game.clashToDamage();
  expect(game.playerTwo.at(haven, "clash").counters.streak).toBe(1);
});
it("leaving play clears Assemble's removal schedule and counters", () => {
  const game = trap();
  activate(game);
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(bounce, game.playerTwo.at(haven, "clash"));
  const returned = game.playerTwo.hand(haven);
  expect(returned.counters).toEqual({});
  expect(returned.removeCountersAfterClash).toBeUndefined();
  game.clashToDamage();
  expect(returned.counters).toEqual({});
});
it("negating Assemble adds no counters and schedules no removal", () => {
  const game = trap();
  game.playerTwo.respond(assemble, game.playerTwo.at(haven, "clash"));
  game.playerOne.respond(negate);
  settle(game);
  expect(game.playerTwo.at(haven, "clash").counters.streak).toBe(5);
  expect(game.playerTwo.at(haven, "clash").removeCountersAfterClash).toBeUndefined();
});
it("Assemble rejects opposing Clash and friendly Contender targets atomically", () => {
  const game = trap();
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(assemble, game.playerOne.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
  expect(game.playerTwo.respondFail(assemble, game.playerTwo.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
function basic(card = haven) {
  return Spec.fromFixture({
    definitions: [hero, resource, card, other],
    playerOne: { contender: hero, clash: [card], hand: [duo], resource: [resource, resource] },
    playerTwo: { contender: hero, clash: [other] },
  });
}
function count(game: Spec, value: number) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing count choice");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: String(value),
  });
  settle(game);
}
it.each([0, 1, 2])(
  "Shugaboo & Haven puts the chosen %s counters and only buffs after a positive placement",
  (amount) => {
    const game = basic();
    game.playerOne.playAndResolve(duo, game.playerOne.at(haven, "clash"));
    settle(game);
    count(game, amount);
    expect(game.playerOne.at(haven, "clash").counters.streak ?? 0).toBe(amount);
    expect(game.playerOne.atk(haven)).toBe(amount > 0 ? 3 : 1);
    expect(game.playerOne.dfn(haven)).toBe(amount > 0 ? 11 : 9);
    game.playerOne.endTurn();
    expect(game.playerOne.atk(haven)).toBe(1);
    expect(game.playerOne.at(haven, "clash").counters.streak ?? 0).toBe(amount);
  },
);
it("Shugaboo & Haven does not buff a non-Haven Clash", () => {
  const game = basic(other);
  game.playerOne.playAndResolve(duo, game.playerOne.at(other, "clash"));
  settle(game);
  count(game, 2);
  expect(game.playerOne.at(other, "clash").counters.streak).toBe(2);
  expect(game.playerOne.atk(other)).toBe(1);
});
it("a copied counter choice preserves the declared Haven target", () => {
  const original = basic();
  original.playerOne.playAndResolve(duo, original.playerOne.at(haven, "clash"));
  settle(original);
  const game = Spec.fromState(structuredClone(original.state));
  count(game, 1);
  expect(game.playerOne.at(haven, "clash").counters.streak).toBe(1);
  expect(game.playerOne.atk(haven)).toBe(3);
  expect(original.playerOne.at(haven, "clash").counters.streak ?? 0).toBe(0);
  expect(original.state.pendingChoices).toHaveLength(1);
});
it("counter count choices reject wrong actors and numbers atomically", () => {
  const game = basic();
  game.playerOne.playAndResolve(duo, game.playerOne.at(haven, "clash"));
  settle(game);
  const choice = game.state.pendingChoices[0];
  const before = structuredClone(game.state);
  for (const optionId of ["-1", "3", "1.5", "bad"]) {
    expect(
      game.fail({ type: "resolveChoice", playerId: "player-one", choiceId: choice.id, optionId }),
    ).toBeTruthy();
    expect(game.state).toEqual(before);
  }
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: choice.id,
      optionId: "1",
    }),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Shugaboo & Haven rejects opposing and Contender targets before payment", () => {
  const game = basic();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(duo, game.playerTwo.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
  expect(game.playerOne.playFail(duo, game.playerOne.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});

it("canceling the attack still removes Assemble's added counters", () => {
  const game = trap();
  activate(game);
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(cancel);
  expect(game.state.clash).toBeNull();
  expect(game.playerTwo.at(haven, "clash").counters.streak).toBe(5);
  expect(game.playerTwo.at(haven, "clash").removeCountersAfterClash).toBeUndefined();
});
