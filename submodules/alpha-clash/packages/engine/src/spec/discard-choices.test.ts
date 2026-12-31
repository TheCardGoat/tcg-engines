import { expect, it } from "vite-plus/test";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const cheap: AcActionCard = {
  id: "discard-cheap",
  name: "Cheap",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const costly: AcActionCard = { ...cheap, id: "discard-costly", name: "Costly", cost: { total: 4 } };
const third: AcActionCard = { ...cheap, id: "discard-third", name: "Third" };
const contender: AcContenderCard = {
  id: "discard-contender",
  name: "Contender",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
function action(id: string, effects: AcActionCard["effects"]): AcActionCard {
  return { ...cheap, id, name: id, effects };
}
function answer(game: Spec, id: string): void {
  game.resolveTriggerOrder();
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId: id });
  game.resolveTriggerOrder();
}

it("The affected opponent chooses its discard; a later friendly heal preserves the source controller", () => {
  const spell = action("discard-opponent", [
    { type: "discard", controller: "opponent", amount: 1 },
    { type: "gainHealth", controller: "friendly", amount: 2 },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, costly, contender],
    playerOne: { contender, health: 20, hand: [spell] },
    playerTwo: { contender, health: 20, hand: [cheap, costly] },
  });
  const played = game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices[0]?.playerId).toBe("player-two");
  expect(game.zone(played)).toBe("standby");
  expect(game.playerOne.health()).toBe(20);
  answer(game, game.playerTwo.at(costly, "hand").instanceId);
  expect(game.playerTwo.at(costly, "oblivion").zone).toBe("oblivion");
  expect(game.playerTwo.at(cheap, "hand").zone).toBe("hand");
  expect(game.playerOne.health()).toBe(22);
  expect(game.playerTwo.health()).toBe(20);
  expect(game.zone(played)).toBe("oblivion");
});

it("Two chosen discards preserve the first binding and actual count through copied choices", () => {
  const spell = action("discard-binding", [
    { type: "discard", controller: "friendly", amount: 2, bind: "first" },
    {
      type: "gainHealth",
      controller: "friendly",
      amount: { type: "boundProperty", binding: "first", property: "resourceCostTotal" },
    },
    { type: "draw", controller: "friendly", amount: 1 },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, costly, third, contender],
    playerOne: { contender, health: 20, hand: [spell, cheap, costly, third], deck: [cheap] },
  });
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  answer(game, game.playerOne.at(costly, "hand").instanceId);
  expect(game.playerOne.health()).toBe(20);
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, copy.playerOne.at(third, "hand").instanceId);
  expect(copy.playerOne.health()).toBe(24);
  expect(copy.state.discardedThisTurn["player-one"]).toBe(2);
  expect(copy.playerOne.handCount()).toBe(2);
  expect(game.playerOne.health()).toBe(20);
});

it("Discarded count reaches the following stat effect after multiple selections", () => {
  const victim: AcClashCard = {
    id: "discard-victim",
    name: "Victim",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 5,
  };
  const spell = action("discard-count", [
    { type: "discard", controller: "friendly", amount: 2 },
    {
      type: "modifyStats",
      target: { type: "card", controller: "opponent", zones: ["clash"] },
      defense: { type: "discardedCount", times: -1 },
      duration: "endOfTurn",
    },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, costly, third, victim],
    playerOne: { hand: [spell, cheap, costly, third] },
    playerTwo: { clash: [victim] },
  });
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  answer(game, game.playerOne.at(cheap, "hand").instanceId);
  expect(game.playerTwo.dfn(victim)).toBe(5);
  answer(game, game.playerOne.at(costly, "hand").instanceId);
  expect(game.playerTwo.dfn(victim)).toBe(3);
});

it.each([0, 1])("Discard uses as many cards as available then continues: hand size %i", (count) => {
  const spell = action("discard-short", [
    { type: "discard", controller: "opponent", amount: 3 },
    { type: "loseHealth", controller: "opponent", amount: 1 },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, contender],
    playerOne: { hand: [spell] },
    playerTwo: { contender, hand: count ? [cheap] : [] },
  });
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.handCount()).toBe(0);
  expect(game.playerTwo.health()).toBe(29);
  expect(game.state.discardedThisTurn["player-two"]).toBe(count);
});

it("Zero discard amount neither prompts nor moves cards", () => {
  const spell = action("discard-zero", [{ type: "discard", controller: "opponent", amount: 0 }]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, costly],
    playerOne: { hand: [spell] },
    playerTwo: { hand: [cheap, costly] },
  });
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.handCount()).toBe(2);
});

it("A required discard rejects decline, the other player's card, and the other player answering atomically", () => {
  const spell = action("discard-validation", [
    { type: "discard", controller: "opponent", amount: 1 },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, costly, third],
    playerOne: { hand: [spell, third] },
    playerTwo: { hand: [cheap, costly] },
  });
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  const choice = game.state.pendingChoices[0];
  const snapshot = structuredClone(game.state);
  for (const optionId of ["no", game.playerOne.at(third, "hand").instanceId]) {
    expect(
      game.fail({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId,
      }),
    ).toContain("legal candidate");
    expect(game.state).toEqual(snapshot);
  }
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: "player-one",
      choiceId: choice.id,
      optionId: game.playerTwo.at(cheap, "hand").instanceId,
    }),
  ).toContain("other player");
  expect(game.state).toEqual(snapshot);
});

it("A type-filtered discard uses only eligible Clash cards and actual counts", () => {
  const victim: AcClashCard = {
    id: "discard-clash",
    name: "Clash",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 2,
  };
  const spell = action("discard-filter", [
    { type: "discard", controller: "opponent", amount: 2, cardTypes: ["clash"] },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, victim],
    playerOne: { hand: [spell] },
    playerTwo: { hand: [victim, cheap] },
  });
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.playerTwo.at(victim, "oblivion").zone).toBe("oblivion");
  expect(game.playerTwo.at(cheap, "hand").zone).toBe("hand");
  expect(game.state.discardedThisTurn["player-two"]).toBe(1);
});

it("Explicit random discard skips a choice, updates counts, and advances the seeded RNG", () => {
  const spell = action("discard-random", [
    { type: "discard", controller: "opponent", amount: 1, random: true },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, costly],
    playerOne: { hand: [spell] },
    playerTwo: { hand: [cheap, costly] },
  });
  const rng = game.state.rngState;
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.handCount()).toBe(1);
  expect(game.state.discardedThisTurn["player-two"]).toBe(1);
  expect(game.state.rngState).not.toBe(rng);
});

it("Both players discard in active-player order, each answering its own choice", () => {
  const quick: AcActionCard = {
    ...action("discard-both", [{ type: "discard", controller: "any", amount: 1 }]),
    subtype: "quick",
    counterTags: ["counter-play"],
  };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [quick, cheap, costly],
    playerOne: { hand: [quick, cheap, costly] },
    playerTwo: { hand: [cheap, cheap, costly] },
  });
  game.playerTwo.play(cheap);
  game.playerOne.respond(quick);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices[0]?.playerId).toBe("player-two");
  answer(game, game.playerTwo.at(costly, "hand").instanceId);
  expect(game.state.pendingChoices[0]?.playerId).toBe("player-one");
  answer(game, game.playerOne.at(costly, "hand").instanceId);
  expect(game.state.discardedThisTurn).toEqual({ "player-one": 1, "player-two": 1 });
});

it("Discard triggers wait until all selections finish, so triggered draws cannot change the discard candidates", () => {
  const watcher: AcClashCard = {
    id: "discard-watcher",
    name: "Watcher",
    cardType: "clash",
    colors: [],
    cost: { total: 0 },
    attack: 1,
    defense: 3,
    abilities: [
      {
        kind: "triggered",
        text: "Draw when you discard",
        trigger: { event: "cardDiscarded" },
        observer: { controller: "friendly" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const spell = action("discard-trigger-order", [
    { type: "discard", controller: "friendly", amount: 2 },
  ]);
  const game = Spec.fromFixture({
    definitions: [spell, cheap, costly, third, watcher],
    playerOne: { clash: [watcher], hand: [spell, cheap, costly, third], deck: [cheap, costly] },
  });
  game.playerOne.play(spell);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  answer(game, game.playerOne.at(costly, "hand").instanceId);
  expect(game.state.deckOrder["player-one"]).toHaveLength(2);
  expect(game.playerOne.handCount()).toBe(2);
  answer(game, game.playerOne.at(third, "hand").instanceId);
  expect(game.state.deckOrder["player-one"]).toHaveLength(0);
  expect(game.playerOne.handCount()).toBe(3);
});

it("A Trap containing a discard waits for the selection and later effects before leaving play", () => {
  const trap: AcAccessoryCard = {
    id: "discard-trap",
    name: "Trap",
    cardType: "accessory",
    subtype: "trap",
    colors: [],
    cost: { total: 0 },
    counterTags: ["counter-play"],
    effects: [
      { type: "discard", controller: "friendly", amount: 1 },
      { type: "gainHealth", controller: "friendly", amount: 2 },
    ],
  };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [trap, cheap, costly, contender],
    playerOne: {
      contender,
      health: 20,
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      hand: [cheap, costly],
    },
    playerTwo: { hand: [cheap] },
  });
  const source = game.playerOne.at(trap, "accessory");
  game.playerTwo.play(cheap);
  game.playerOne.respond(trap);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.zone(source)).toBe("accessory");
  expect(game.playerOne.health()).toBe(20);
  answer(game, game.playerOne.at(costly, "hand").instanceId);
  expect(game.zone(source)).toBe("oblivion");
  expect(game.playerOne.health()).toBe(22);
});
