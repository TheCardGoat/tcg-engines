import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const nimble = getCard("ac-ac3-097"),
  nanite = getCard("ac-ac3-101");
const body: AcClashCard = {
  id: "nimble-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
  affiliation: "rogue",
};
const mean: AcClashCard = { ...body, id: "nimble-mean", name: "Mean-Streak, Test" };
const safe: AcClashCard = { ...body, id: "nimble-safe", name: "Safe", keywords: ["safeguard"] };
const resource: AcActionCard = {
  id: "nimble-resource",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const seed: AcActionCard = {
  ...resource,
  id: "nimble-seed",
  name: "Seed",
  effects: [
    {
      type: "addCounters",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      counter: "streak",
      amount: 2,
    },
  ],
};
const bountySeed: AcActionCard = {
  ...seed,
  id: "nimble-bounty",
  name: "Bounty Seed",
  effects: [
    {
      type: "addCounters",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      counter: "bounty",
      amount: 2,
    },
  ],
};
const lethal: AcActionCard = {
  ...resource,
  id: "nimble-lethal",
  name: "Lethal",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 9,
      damageType: "non-clash",
    },
  ],
};
const send: AcActionCard = {
  ...resource,
  id: "nimble-send",
  name: "Send",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function target(game: Spec, id: string) {
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target choice");
  expect(c.candidates).toContain(id);
  answer(game, id);
}
function nimbleGame() {
  return Spec.fromFixture({
    definitions: [body, mean, safe, resource, seed, bountySeed, lethal, send],
    playerOne: {
      clash: [nimble, body, mean, safe],
      hand: [seed, bountySeed, lethal, send],
      deck: [resource],
    },
    playerTwo: { clash: [mean, body], deck: [resource] },
  });
}
it("Nimble Scrapper moves exactly one Streak Counter to another friendly Clash", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(seed, nimble);
  game.playerOne.playAndResolve(bountySeed, nimble);
  game.playerOne.attack(nimble, game.playerTwo.contender());
  answer(game, "yes");
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Missing target");
  expect(c.candidates).not.toContain(game.playerOne.at(nimble, "clash").instanceId);
  expect(c.candidates).not.toContain(game.playerTwo.at(body, "clash").instanceId);
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: game.playerOne.at(nimble, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
  target(game, game.playerOne.at(body, "clash").instanceId);
  expect(game.playerOne.at(nimble, "clash").counters).toEqual({ streak: 1, bounty: 2 });
  expect(game.playerOne.at(body, "clash").counters.streak).toBe(1);
});
it("Nimble's transfer does not create a Streak Counter when the source has none", () => {
  const game = nimbleGame();
  game.playerOne.attack(nimble, game.playerTwo.contender());
  answer(game, "yes");
  target(game, game.playerOne.at(body, "clash").instanceId);
  expect(game.playerOne.at(body, "clash").counters.streak ?? 0).toBe(0);
});
it("Nimble's transfer may be declined without removing counters", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(seed, nimble);
  game.playerOne.attack(nimble, game.playerTwo.contender());
  answer(game, "no");
  expect(game.playerOne.at(nimble, "clash").counters.streak).toBe(2);
});
it("Nimble can target a friendly Safeguard Clash for its transfer", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(seed, nimble);
  game.playerOne.attack(nimble, game.playerTwo.contender());
  answer(game, "yes");
  target(game, game.playerOne.at(safe, "clash").instanceId);
  expect(game.playerOne.at(safe, "clash").counters.streak).toBe(1);
});
it("Nimble's pending transfer survives a copied state", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(seed, nimble);
  game.playerOne.attack(nimble, game.playerTwo.contender());
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  for (const current of [game, copy])
    target(current, current.playerOne.at(body, "clash").instanceId);
  expect(copy.state).toEqual(game.state);
});
it("Nimble gains one Streak Counter for a friendly Mean-Streak defeat", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(lethal, game.playerOne.at(mean, "clash"));
  expect(game.playerOne.at(nimble, "clash").counters.streak).toBe(1);
  expect(game.playerOne.at(mean, "oblivion").zone).toBe("oblivion");
});
it("Nimble ignores a friendly defeat with a different name", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(lethal, body);
  expect(game.playerOne.at(nimble, "clash").counters.streak ?? 0).toBe(0);
});
it("Nimble ignores an opposing Mean-Streak defeat", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(lethal, game.playerTwo.at(mean, "clash"));
  expect(game.playerOne.at(nimble, "clash").counters.streak ?? 0).toBe(0);
});
it("Sending a friendly Mean-Streak is not a defeat and grants Nimble no counter", () => {
  const game = nimbleGame();
  game.playerOne.playAndResolve(send, game.playerOne.at(mean, "clash"));
  expect(game.playerOne.at(nimble, "clash").counters.streak ?? 0).toBe(0);
});
it("Another friendly Clash attacking does not trigger Nimble's transfer", () => {
  const game = nimbleGame();
  game.playerOne.attack(body, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
function naniteGame(
  attacker: AcClashCard = body,
  blue = true,
  activePlayer?: "player-one" | "player-two",
) {
  const black: AcActionCard = { ...resource, id: "nimble-black", name: "Black", colors: ["black"] };
  return Spec.fromFixture({
    activePlayer,
    definitions: [body, attacker, mean, safe, resource, black],
    playerOne: {
      clash: [attacker],
      accessory: [nanite],
      resource: [blue ? resource : black],
      deck: [resource],
    },
    playerTwo: { clash: [mean, safe, body], deck: [resource] },
  });
}
it("Nanite pays one blue resource on a friendly Rogue attack and puts Bounty on an opposing Clash", () => {
  const game = naniteGame();
  game.playerOne.attack(body, game.playerTwo.contender());
  answer(game, "yes");
  expect(game.playerOne.at(resource, "resource").ready).toBe(false);
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).not.toContain(game.playerOne.at(body, "clash").instanceId);
  expect(c.candidates).not.toContain(game.playerTwo.at(safe, "clash").instanceId);
  expect(c.candidates).not.toContain(game.playerTwo.contender().instanceId);
  target(game, game.playerTwo.at(mean, "clash").instanceId);
  expect(game.playerTwo.at(mean, "clash").counters.bounty).toBe(1);
});
it("Nanite's payment may be declined", () => {
  const game = naniteGame();
  game.playerOne.attack(body, game.playerTwo.contender());
  answer(game, "no");
  expect(game.playerOne.at(resource, "resource").ready).toBe(true);
  expect(game.playerTwo.at(mean, "clash").counters.bounty ?? 0).toBe(0);
});
it("Nanite grants no Bounty when its blue payment is unavailable", () => {
  const game = naniteGame(body, false);
  game.playerOne.attack(body, game.playerTwo.contender());

  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.at(mean, "clash").counters.bounty ?? 0).toBe(0);
});
it("Nanite ignores a friendly non-Rogue Clash attack", () => {
  const other: AcClashCard = { ...body, affiliation: "alpha" };
  const game = naniteGame(other);
  game.playerOne.attack(other, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Nanite ignores an opposing Rogue Clash attack", () => {
  const game = naniteGame(body, true, "player-two");
  game.playerTwo.attack(body, game.playerOne.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Nanite ignores a friendly Contender attack", () => {
  const game = naniteGame();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Nanite's paid target choice survives a copied state", () => {
  const game = naniteGame();
  game.playerOne.attack(body, game.playerTwo.contender());
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  for (const current of [game, copy])
    target(current, current.playerTwo.at(mean, "clash").instanceId);
  expect(copy.state).toEqual(game.state);
});
it("Rule 119.3 moving a counter onto the same object leaves its counters unchanged", () => {
  const transfer: AcActionCard = {
    ...resource,
    id: "nimble-same",
    name: "Same",
    effects: [
      {
        type: "moveCounters",
        source: { type: "card", cardTypes: ["clash"], zones: ["clash"], nameIncludes: "Body" },
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
        counter: "streak",
        amount: 1,
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, seed, transfer],
    playerOne: { clash: [body], hand: [seed, transfer] },
  });
  game.playerOne.playAndResolve(seed, body);
  game.playerOne.playAndResolve(transfer, body);
  expect(game.playerOne.at(body, "clash").counters.streak).toBe(2);
});
it("Rule 119.3 a destination that leaves play does not remove counters from the source", () => {
  const transfer: AcActionCard = {
    ...resource,
    id: "nimble-departure",
    name: "Departure",
    effects: [
      { type: "bindTarget", binding: "destination" },
      {
        type: "sendToOblivion",
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      },
      {
        type: "moveCounters",
        source: { type: "card", cardTypes: ["clash"], zones: ["clash"], nameIncludes: "Body" },
        target: { type: "bound", binding: "destination" },
        counter: "streak",
        amount: 1,
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, mean, seed, transfer],
    playerOne: { clash: [body, mean], hand: [seed, transfer] },
  });
  game.playerOne.playAndResolve(seed, body);
  game.playerOne.playAndResolve(transfer, mean);
  expect(game.playerOne.at(body, "clash").counters.streak).toBe(2);
  expect(game.playerOne.at(mean, "oblivion").counters.streak ?? 0).toBe(0);
});
