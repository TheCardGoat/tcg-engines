import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const shifting = getCard("ac-ac2-095");
const body: AcClashCard = {
  id: "shifting-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const second: AcClashCard = { ...body, id: "shifting-second", name: "Second" };
const relic: AcAccessoryCard = {
  id: "shifting-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "shifting-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "shifting-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const trap: AcAccessoryCard = {
  cardType: "accessory",
  colors: [],
  cost: { total: 0 },
  id: "shifting-trap",
  name: "Trap",
  subtype: "trap",
  effects: [],
  counterTags: ["counter-play"],
};
const resource: AcActionCard = {
  id: "shifting-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "shifting-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
function setup(counters: Record<string, number>, onRelic = false, resources = 2) {
  const seed: AcActionCard = {
    ...resource,
    id: "shifting-seed",
    name: "Seed",
    effects: Object.entries(counters).map(([counter, amount]) => ({
      type: "addCounters",
      target: { type: "card", chosen: true, zones: ["clash", "accessory"] },
      counter,
      amount,
    })),
  };
  const game = Spec.fromFixture({
    definitions: [resource, body, second, relic, weapon, contenderWeapon, trap, seed, bounce],
    playerOne: {
      clash: [body, second],
      accessory: [relic, weapon, contenderWeapon, { card: trap, faceDown: true }],
      hand: [seed, shifting],
      resource: Array.from({ length: resources }, () => resource),
      deck: [resource, resource, resource],
    },
    playerTwo: {
      clash: [body],
      accessory: [relic],
      hand: [bounce],
      deck: [resource, resource, resource],
    },
  });
  const target = onRelic ? game.playerOne.at(relic, "accessory") : game.playerOne.at(body, "clash");
  game.playerOne.playAndResolve(seed, target);
  return { game, target };
}
function choose(game: Spec, counter: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal") throw new Error("Missing counter choice");
  const option = choice.options.find(
    (candidate) => candidate.label === `Remove one ${counter} Counter`,
  );
  if (!option) throw new Error("Missing counter option " + counter);
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
}
it.each([0, 1, 2, 3, 5])(
  "Removing %s available counters buffs only after removing two",
  (count) => {
    const { game, target } = setup({ streak: count });
    game.playerOne.playAndResolve(shifting, target);
    expect(target.counters.streak ?? 0).toBe(Math.max(0, count - 2));
    expect(game.playerOne.atk(body)).toBe(count >= 2 ? 3 : 2);
    expect(game.playerOne.dfn(second)).toBe(count >= 2 ? 9 : 8);
    expect(game.playerTwo.atk(body)).toBe(2);
    expect(game.state.pendingChoices).toHaveLength(0);
  },
);
it("Two Collection Counters on a Relic can supply the removal", () => {
  const { game, target } = setup({ collection: 2 }, true);
  game.playerOne.playAndResolve(shifting, target);
  expect(target.counters.collection).toBe(0);
  expect(game.playerOne.atk(body)).toBe(3);
  expect(game.playerOne.dfn(body)).toBe(9);
});
it("The player can remove two counters of one name and preserve the other name", () => {
  const { game, target } = setup({ streak: 3, toxic: 2 });
  game.playerOne.playAndResolve(shifting, target);
  expect(game.playerOne.atk(body)).toBe(2);
  choose(game, "streak");
  expect(target.counters).toEqual({ streak: 3, toxic: 2 });
  expect(game.playerOne.atk(body)).toBe(2);
  choose(game, "streak");
  expect(target.counters).toEqual({ streak: 1, toxic: 2 });
  expect(game.playerOne.atk(body)).toBe(3);
});
it("The player can remove counters of different names", () => {
  const { game, target } = setup({ streak: 2, collection: 2, toxic: 1 });
  game.playerOne.playAndResolve(shifting, target);
  choose(game, "collection");
  choose(game, "toxic");
  expect(target.counters).toEqual({ streak: 2, collection: 1, toxic: 0 });
  expect(game.playerOne.dfn(second)).toBe(9);
});
it("A copied pending choice completes with the same counter counts and buff", () => {
  const { game, target } = setup({ streak: 2, toxic: 2 });
  game.playerOne.playAndResolve(shifting, target);
  choose(game, "streak");
  const copy = Spec.fromState(structuredClone(game.state));
  choose(game, "toxic");
  choose(copy, "toxic");
  expect(copy.state).toEqual(game.state);
  expect(copy.playerOne.atk(body)).toBe(3);
});
it("Only the effect controller can answer, and invalid choices do not mutate state", () => {
  const { game, target } = setup({ streak: 2, toxic: 2 });
  game.playerOne.playAndResolve(shifting, target);
  const choice = game.state.pendingChoices[0];
  for (const [playerId, optionId] of [
    [game.playerTwo.playerId, "0"],
    [game.playerOne.playerId, "bad"],
  ] as const) {
    const before = structuredClone(game.state);
    expect(
      game.fail({ type: "resolveChoice", playerId, choiceId: choice.id, optionId }),
    ).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("The buff expires at turn end and affects only Clash cards already present", () => {
  const newcomer: AcClashCard = { ...body, id: "shifting-newcomer", name: "Newcomer" };
  const seed: AcActionCard = {
    ...resource,
    id: "shifting-expiry-seed",
    name: "Seed",
    effects: [
      {
        type: "addCounters",
        target: { type: "card", chosen: true, zones: ["clash"] },
        counter: "streak",
        amount: 2,
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, resource, seed, newcomer],
    playerOne: {
      clash: [body],
      hand: [seed, shifting, newcomer],
      resource: [resource, resource],
      deck: [resource],
    },
    playerTwo: { deck: [resource] },
  });
  game.playerOne.playAndResolve(seed, game.playerOne.at(body, "clash"));
  game.playerOne.playAndResolve(shifting, game.playerOne.at(body, "clash"));
  game.playerOne.playAndResolve(newcomer);
  expect(game.playerOne.atk(newcomer)).toBe(2);
  expect(game.playerOne.atk(body)).toBe(3);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(2);
  expect(game.playerOne.dfn(body)).toBe(8);
});
it("Shifting Priorities rejects Weapons, Contender Weapons, Traps, Contenders, and opposing cards", () => {
  const { game } = setup({ streak: 2 });
  for (const target of [
    game.playerOne.at(weapon, "accessory"),
    game.playerOne.at(contenderWeapon, "accessory"),
    game.playerOne.at(trap, "accessory"),
    game.playerOne.contender(),
    game.playerTwo.at(body, "clash"),
    game.playerTwo.at(relic, "accessory"),
  ]) {
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(shifting, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("The target can leave during Counter–Play, preventing removal and the buff", () => {
  const { game, target } = setup({ streak: 2 });
  game.playerOne.play(shifting, target);
  game.playerTwo.respond(bounce, target);
  for (let i = 0; i < 20 && game.state.responseWindow; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  expect(target.zone).toBe("hand");
  expect(game.playerOne.atk(second)).toBe(2);
});
it("The printed resource cost must still be paid", () => {
  const { game, target } = setup({ streak: 2 }, false, 1);
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(shifting, target)).toBeTruthy();
  expect(game.state).toEqual(before);
});
