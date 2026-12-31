import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const quick = getCard("ac-ac3-099");
const body: AcClashCard = {
  id: "quicker-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "quicker-other", name: "Other" };
const hero: AcContenderCard = {
  id: "quicker-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const card: AcActionCard = {
  id: "quicker-card",
  name: "Hand Card",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const second: AcActionCard = { ...card, id: "quicker-second", name: "Second Card" };
const third: AcActionCard = { ...card, id: "quicker-third", name: "Third Card" };
const deckCard: AcActionCard = { ...card, id: "quicker-deck", name: "Drawn Card" };
function seed(amount: number, counter = "streak"): AcActionCard {
  return {
    ...card,
    id: `quicker-seed-${counter}-${amount}`,
    name: `Seed ${counter} ${amount}`,
    effects: [
      {
        type: "addCounters",
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
        counter,
        amount,
      },
    ],
  };
}
const ready: AcActionCard = {
  ...card,
  id: "quicker-ready",
  name: "Ready",
  effects: [
    {
      type: "ready",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const remove: AcActionCard = {
  ...card,
  id: "quicker-remove",
  name: "Remove",
  effects: [
    {
      type: "addCounters",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      counter: "streak",
      amount: -5,
    },
  ],
};
function setup(count = 5, hand = 3) {
  const seeds = [seed(1), seed(3), seed(4), seed(5), seed(6), seed(5, "bounty")];
  const game = Spec.fromFixture({
    definitions: [body, other, hero, card, second, third, deckCard, ready, remove, ...seeds],
    playerOne: {
      contender: hero,
      clash: [quick, body, other],
      hand: [...seeds, ready, remove],
      deck: Array.from({ length: 8 }, () => deckCard),
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      hand: [card, second, third].slice(0, hand),
      deck: Array.from({ length: 8 }, () => deckCard),
    },
  });
  if (count) game.playerOne.playAndResolve(seed(count), game.playerOne.at(body, "clash"));
  return game;
}
function discardAll(game: Spec) {
  let guard = 0;
  while (game.state.pendingChoices.length && guard++ < 12) {
    const c = game.state.pendingChoices[0];
    if (c.kind !== "target" || !c.discard) throw new Error("Expected discard");
    expect(c.playerId).toBe(game.playerTwo.playerId);
    game.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: c.candidates.at(-1),
    });
  }
  expect(guard).toBeLessThan(12);
}
function damage(game: Spec) {
  game.playerOne.attack(quick, game.playerTwo.contender());
  game.clashToDamage();
}
it.each([0, 4, 5, 6])("The granted damage ability requires five Streak Counters: %s", (count) => {
  const game = setup(count);
  damage(game);
  if (count >= 5) {
    discardAll(game);
    expect(game.playerTwo.handCount()).toBe(2);
    expect(game.playerTwo.instances(deckCard).filter((c) => c.zone === "hand")).toHaveLength(2);
  } else {
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(game.playerTwo.handCount()).toBe(3);
  }
});
it.each([0, 1, 2, 3])(
  "Discarding a hand of %s cards draws exactly one fewer, clamped at zero",
  (hand) => {
    const game = setup(5, hand);
    damage(game);
    discardAll(game);
    expect(game.playerTwo.handCount()).toBe(Math.max(0, hand - 1));
    expect(game.playerTwo.instances(card).filter((c) => c.zone === "oblivion")).toHaveLength(
      hand ? 1 : 0,
    );
  },
);
it("The attacking player's hand and deck do not pay for the damaged player's discard/draw", () => {
  const game = setup();
  const before = game.playerOne.handCount();
  const deck = game.state.deckOrder[game.playerOne.playerId].length;
  damage(game);
  discardAll(game);
  expect(game.playerOne.handCount()).toBe(before);
  expect(game.state.deckOrder[game.playerOne.playerId]).toHaveLength(deck);
});
it("The five-counter threshold sums Streak Counters across friendly Clash cards", () => {
  const game = setup(0);
  game.playerOne.playAndResolve(seed(4), game.playerOne.at(body, "clash"));
  game.playerOne.playAndResolve(seed(1), other);
  damage(game);
  discardAll(game);
  expect(game.playerTwo.handCount()).toBe(2);
});
it("Opposing Streak Counters do not satisfy the threshold", () => {
  const game = setup(4);
  game.playerOne.playAndResolve(seed(1), game.playerTwo.at(body, "clash"));
  damage(game);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.handCount()).toBe(3);
});
it("A different counter kind does not satisfy the threshold", () => {
  const game = setup(0);
  game.playerOne.playAndResolve(seed(5, "bounty"), game.playerOne.at(body, "clash"));
  damage(game);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.handCount()).toBe(3);
});
it("The threshold is checked at damage time, not when the Attack ability grants it", () => {
  const response: AcActionCard = {
    ...remove,
    id: "quicker-response",
    subtype: "quick",
    counterTags: ["counter-attack"],
  };
  const game = Spec.fromFixture({
    definitions: [hero, body, seed(5), response, card, second, third, deckCard],
    playerOne: { contender: hero, clash: [quick, body], hand: [seed(5)] },
    playerTwo: {
      contender: hero,
      hand: [response, card, second, third],
      deck: [deckCard, deckCard],
    },
  });
  game.playerOne.playAndResolve(seed(5), game.playerOne.at(body, "clash"));
  game.playerOne.attack(quick, game.playerTwo.contender());
  game.playerTwo.respond(response, game.playerOne.at(body, "clash"));
  game.playerOne.passRound();
  game.clashToDamage();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.handCount()).toBe(3);
});
it("Another friendly Clash's damage does not trigger Quick's granted ability", () => {
  const game = setup();
  game.playerOne.attack(body, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.handCount()).toBe(3);
});
it("The Attack-granted ability expires at turn end", () => {
  const game = setup(4);
  damage(game);
  if (game.state.clash) game.clashToDamage();
  game.playerOne.endTurn();
  expect(
    game.playerOne.at(quick, "clash").temporaryMods.filter((m) => m.grantedAbility),
  ).toHaveLength(0);
});
it("A copied discard choice preserves the recipient and the number drawn", () => {
  const game = setup();
  damage(game);
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected discard");
  game.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    optionId: c.candidates[0],
  });
  expect(game.playerTwo.handCount()).toBe(2);
  const copy = Spec.fromState(structuredClone(game.state));
  discardAll(game);
  discardAll(copy);
  expect(copy.state).toEqual(game.state);
  expect(copy.playerTwo.handCount()).toBe(2);
});
it("Preventing all clash damage to the Contender does not discard that player's hand", () => {
  const defended: AcContenderCard = { ...hero, id: "quicker-defended", defense: 3 };
  const game = Spec.fromFixture({
    definitions: [defended, body, seed(5), card, second, third],
    playerOne: { clash: [quick, body], hand: [seed(5)] },
    playerTwo: { contender: defended, hand: [card, second, third] },
  });
  game.playerOne.playAndResolve(seed(5), game.playerOne.at(body, "clash"));
  damage(game);
  expect(game.playerTwo.health()).toBe(30);
  expect(game.playerTwo.handCount()).toBe(3);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Quicker than Quick's Exclusive keyword prevents playing a second copy", () => {
  const game = Spec.fromFixture({
    definitions: [deckCard],
    playerOne: {
      clash: [quick],
      hand: [quick],
      resource: [deckCard, deckCard, deckCard, deckCard],
    },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(game.playerOne.at(quick, "hand"))).toContain("Exclusive");
  expect(game.state).toEqual(before);
});
