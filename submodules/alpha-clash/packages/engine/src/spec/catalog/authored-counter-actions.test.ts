import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const accumulation = getCard("ac-ac2-094"),
  dauntless = getCard("ac-ac2-096");
const resource: AcActionCard = {
  id: "counter-action-resource",
  name: "Resource",
  cardType: "action",
  colors: ["blue"],
  subtype: "basic",
  cost: { total: 0 },
  effects: [],
};
const relic: AcAccessoryCard = {
  id: "counter-action-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "counter-action-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const body: AcClashCard = {
  id: "counter-action-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const attacker: AcClashCard = { ...body, id: "counter-action-attacker", name: "Attacker" };
const bounce: AcActionCard = {
  ...resource,
  id: "counter-action-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function settle(game: Spec) {
  for (let i = 0; i < 20 && game.state.responseWindow; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
it("Accumulation adds two Collection Counters to its controller's Relic", () => {
  const game = Spec.fromFixture({
    definitions: [resource, relic],
    playerOne: {
      accessory: [relic],
      hand: [accumulation],
      resource: [resource, resource, resource],
    },
  });
  game.playerOne.playAndResolve(accumulation, game.playerOne.at(relic, "accessory"));
  expect(game.playerOne.at(relic, "accessory").counters.collection).toBe(2);
});
it("Accumulation rejects another player's Relic and friendly non-Relics", () => {
  const game = Spec.fromFixture({
    definitions: [resource, relic, weapon, body],
    playerOne: {
      accessory: [weapon],
      clash: [body],
      hand: [accumulation],
      resource: [resource, resource, resource],
    },
    playerTwo: { accessory: [relic] },
  });
  for (const target of [
    game.playerTwo.at(relic, "accessory"),
    game.playerOne.at(weapon, "accessory"),
    game.playerOne.at(body, "clash"),
  ]) {
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(accumulation, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
function counterGame(count: number, counter = "streak") {
  const seed: AcActionCard = {
    ...resource,
    id: "counter-action-seed",
    name: "Seed",
    effects: [
      {
        type: "addCounters",
        target: { type: "card", zones: ["clash"], chosen: true },
        counter,
        amount: count,
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [resource, relic, body, attacker, seed, bounce],
    playerOne: { hand: [seed, bounce], clash: [attacker, { card: body, ready: false }] },
    playerTwo: { hand: [dauntless], resource: [resource, resource], accessory: [relic] },
  });
  game.playerOne.playAndResolve(seed, game.playerOne.at(body, "clash"));
  game.playerOne.attack(attacker, game.playerTwo.contender());
  return game;
}
it.each([0, 1, 2, 3, 5])(
  "Dauntless removes available Streak Counters and readies only after removing two: %s",
  (count) => {
    const game = counterGame(count);
    const target = game.playerOne.at(body, "clash");
    game.playerTwo.respond(dauntless, target);
    settle(game);
    expect(target.counters.streak ?? 0).toBe(Math.max(0, count - 2));
    expect(target.ready).toBe(count >= 2);
  },
);
it("Collection Counters cannot pay for Dauntless's Streak removal", () => {
  const game = counterGame(3, "collection");
  const target = game.playerOne.at(body, "clash");
  game.playerTwo.respond(dauntless, target);
  settle(game);
  expect(target.counters.collection).toBe(3);
  expect(target.ready).toBe(false);
});
it("A target leaving during the response cannot be readied in its owner's hand", () => {
  const game = counterGame(2);
  const target = game.playerOne.at(body, "clash");
  game.playerTwo.respond(dauntless, target);
  game.playerOne.respond(bounce, target);
  settle(game);
  expect(target.zone).toBe("hand");
  expect(target.ready).toBe(false);
  expect(target.counters).toEqual({});
});
it("Dauntless rejects a Relic as its target", () => {
  const game = counterGame(2);
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(dauntless, game.playerTwo.at(relic, "accessory"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Dauntless is a Counter–Attack response and cannot be played as a Basic Action", () => {
  const game = Spec.fromFixture({
    definitions: [resource, body],
    playerOne: { hand: [dauntless], clash: [body], resource: [resource, resource] },
  });
  expect(game.playerOne.playFail(dauntless, game.playerOne.at(body, "clash"))).toBeTruthy();
});
