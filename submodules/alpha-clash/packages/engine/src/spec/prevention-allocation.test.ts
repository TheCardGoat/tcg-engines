import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcContenderCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "alloc-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const attacker: AcClashCard = {
  id: "alloc-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 20,
};
const first: AcClashCard = { ...attacker, id: "alloc-first", name: "First", attack: 2 };
const second: AcClashCard = { ...attacker, id: "alloc-second", name: "Second", attack: 4 };
const shield: AcActionCard = {
  id: "alloc-shield",
  name: "Shield",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "preventNextDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      amount: 3,
      damageType: "clash",
      duration: "endOfTurn",
    },
  ],
};
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function setup(
  one = first,
  two = second,
  amount = 3,
  body = attacker,
  extraEffects: readonly AcEffect[] = [],
) {
  const action = {
    ...shield,
    effects: [
      ...(shield.effects ?? []).map((effect) =>
        effect.type === "preventNextDamage" ? { ...effect, amount } : effect,
      ),
      ...extraEffects,
    ],
  };
  const game = Spec.fromFixture({
    definitions: [hero, body, one, two, action],
    playerOne: { contender: hero, health: 20, clash: [body], hand: [action] },
    playerTwo: { contender: hero, health: 20, clash: [one, two] },
  });
  game.playerOne.play(action, game.playerOne.at(body, "clash"));
  settle(game);
  game.playerOne.attack(body, game.playerTwo.contender());
  settle(game);
  game.playerTwo.obstruct([one, two]);
  game.clashToDamage();
  return game;
}
function choose(game: Spec, division: Record<string, number>) {
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "division" || !choice.prevention)
    throw new Error("Missing prevention allocation");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, division });
}
function dealt(game: Spec, body = first) {
  return game.state.damageDealtBySourceThisTurn[game.playerTwo.at(body, "clash").instanceId] ?? 0;
}
it("the protected controller splits its barrier between simultaneous sources before damage", () => {
  const game = setup();
  const choice = game.state.pendingChoices[0];
  expect(choice.playerId).toBe("player-one");
  expect(game.playerOne.at(attacker, "clash").clashDamage).toBe(0);
  expect(dealt(game)).toBe(0);
  choose(game, {
    [game.playerTwo.at(first, "clash").instanceId]: 1,
    [game.playerTwo.at(second, "clash").instanceId]: 2,
  });
  expect(dealt(game)).toBe(1);
  expect(dealt(game, second)).toBe(2);
  expect(game.state.clash).toBeNull();
});
it("the protected controller can allocate the whole barrier to the later source", () => {
  const game = setup();
  choose(game, { [game.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(dealt(game)).toBe(2);
  expect(dealt(game, second)).toBe(1);
});
it("allocations reject wrong actors, unsupported sources, excessive values and incomplete totals atomically", () => {
  const game = setup();
  const choice = game.state.pendingChoices[0];
  const before = structuredClone(game.state);
  const one = game.playerTwo.at(first, "clash").instanceId;
  const two = game.playerTwo.at(second, "clash").instanceId;
  for (const [playerId, division] of [
    ["player-two", { [two]: 3 }],
    ["player-one", {}],
    ["player-one", { [one]: 3 }],
    ["player-one", { [two]: 1.5, [one]: 1.5 }],
    ["player-one", { [two]: -1, [one]: 4 }],
    ["player-one", { [game.playerOne.contender().instanceId]: 3 }],
  ] as const) {
    expect(
      game.fail({ type: "resolveChoice", playerId, choiceId: choice.id, division }),
    ).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("a copied pending allocation resumes damage once and leaves the original untouched", () => {
  const original = setup();
  const game = Spec.fromState(structuredClone(original.state));
  choose(game, { [game.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(dealt(game)).toBe(2);
  expect(dealt(game, second)).toBe(1);
  expect(original.state.pendingChoices).toHaveLength(1);
  expect(dealt(original)).toBe(0);
});
it("a barrier large enough for every source needs no allocation choice", () => {
  const game = setup(first, second, 8);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(dealt(game)).toBe(0);
  expect(dealt(game, second)).toBe(0);
  expect(
    game.playerOne.at(attacker, "clash").temporaryMods.find((mod) => mod.damageBarrier)
      ?.damageBarrier?.remaining,
  ).toBe(2);
});
it("zero attack and source prevention do not take barrier allocation", () => {
  const zero = { ...first, attack: 0 };
  const game = setup(zero);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(dealt(game, second)).toBe(1);
});
it("earlier Superspeed damage spends the barrier before the later simultaneous tier", () => {
  const fast = { ...first, keywords: ["superspeed"] as const };
  const game = setup(fast);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(dealt(game, fast)).toBe(0);
  expect(dealt(game, second)).toBe(3);
});
it("all Superspeed sources resolve as one tier and allow controller allocation", () => {
  const fast = { ...first, keywords: ["superspeed"] as const };
  const other = { ...second, keywords: ["superspeed"] as const };
  const body = { ...attacker, keywords: ["superspeed"] as const };
  const game = setup(fast, other, 3, body);
  choose(game, { [game.playerTwo.at(other, "clash").instanceId]: 3 });
  expect(dealt(game, fast)).toBe(2);
  expect(dealt(game, other)).toBe(1);
});
it("preventing all damage from a Necrotic source avoids its lethal send", () => {
  const necrotic = { ...first, keywords: ["necrotic"] as const };
  const game = setup(necrotic, second, 2);
  choose(game, { [game.playerTwo.at(necrotic, "clash").instanceId]: 2 });
  expect(game.playerOne.at(attacker, "clash").zone).toBe("clash");
  expect(dealt(game, necrotic)).toBe(0);
});

it("multiple Superspeed sources allow allocation before the earlier tier and deal only once", () => {
  const fast = { ...first, keywords: ["superspeed"] as const };
  const other = { ...second, keywords: ["superspeed"] as const };
  const game = setup(fast, other);
  expect(dealt(game, fast)).toBe(0);
  choose(game, { [game.playerTwo.at(other, "clash").instanceId]: 3 });
  expect(dealt(game, fast)).toBe(2);
  expect(dealt(game, other)).toBe(1);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(attacker, "clash").instanceId],
  ).toBe(2);
  expect(game.state.clash).toBeNull();
});
const shortBarrier: AcEffect = {
  type: "preventNextDamage",
  target: {
    type: "card",
    cardTypes: ["clash"],
    controller: "friendly",
    zones: ["clash"],
    chosen: true,
  },
  amount: 2,
  damageType: "clash",
  duration: "endOfNextClashThisTurn",
};
function selectBarrier(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "target" || !choice.damageBarrierOrder)
    throw new Error("Missing barrier order");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
it("the protected controller can use the shorter barrier first", () => {
  const game = setup({ ...first, attack: 0 }, { ...second, attack: 2 }, 3, attacker, [
    shortBarrier,
  ]);
  selectBarrier(game, "1");
  expect(
    game.playerOne.at(attacker, "clash").temporaryMods.find((mod) => mod.damageBarrier)
      ?.damageBarrier?.remaining,
  ).toBe(3);
  expect(dealt(game, second)).toBe(0);
});
it("the protected controller can instead spend the longer barrier", () => {
  const game = setup({ ...first, attack: 0 }, { ...second, attack: 2 }, 3, attacker, [
    shortBarrier,
  ]);
  selectBarrier(game, "0");
  expect(
    game.playerOne.at(attacker, "clash").temporaryMods.find((mod) => mod.damageBarrier)
      ?.damageBarrier?.remaining,
  ).toBe(1);
});
it("a copied barrier-order choice preserves the original and rejects invalid answers", () => {
  const original = setup({ ...first, attack: 0 }, { ...second, attack: 2 }, 3, attacker, [
    shortBarrier,
  ]);
  const game = Spec.fromState(structuredClone(original.state));
  const choice = game.state.pendingChoices[0];
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: "player-one",
      choiceId: choice.id,
      optionId: "99",
    }),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: choice.id,
      optionId: "1",
    }),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
  selectBarrier(game, "1");
  expect(original.state.pendingChoices).toHaveLength(1);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("mixed-duration barriers also offer a choice during the earlier Superspeed tier", () => {
  const fast = { ...second, attack: 2, keywords: ["superspeed"] as const };
  const game = setup({ ...first, attack: 0 }, fast, 3, attacker, [shortBarrier]);
  selectBarrier(game, "1");
  expect(
    game.playerOne.at(attacker, "clash").temporaryMods.find((mod) => mod.damageBarrier)
      ?.damageBarrier?.remaining,
  ).toBe(3);
  expect(dealt(game, fast)).toBe(0);
});
it("Superspeed Breakthrough still uses defense before its lethal assignments", () => {
  const body = { ...attacker, attack: 10, keywords: ["superspeed", "breakthrough"] as const };
  const game = setup({ ...first, defense: 2 }, { ...second, defense: 2 }, 0, body);
  expect(game.playerTwo.health()).toBe(14);
  expect(game.state.clash).toBeNull();
});
it("allocation limits include source damage replacements before prevention", () => {
  const body: AcClashCard = { ...attacker, affiliation: "alpha" };
  const double: AcClashCard = {
    ...first,
    abilities: [
      {
        kind: "static",
        text: "Double clash damage to Alpha Clash cards.",
        clashDamageMultiplier: { affiliations: ["alpha"], multiplier: 2 },
      },
    ],
  };
  const game = setup(double, second, 3, body);
  choose(game, { [game.playerTwo.at(double, "clash").instanceId]: 3 });
  expect(dealt(game, double)).toBe(1);
  expect(dealt(game, second)).toBe(4);
});
it("source allocation determines the actual Recover gains", () => {
  const recovering: AcClashCard = {
    ...first,
    keywords: ["recover"],
    keywordValues: { recover: 4 },
  };
  const other: AcClashCard = { ...second, keywords: ["recover"], keywordValues: { recover: 4 } };
  const game = setup(recovering, other, 2);
  choose(game, { [game.playerTwo.at(recovering, "clash").instanceId]: 2 });
  expect(game.playerTwo.health()).toBe(24);
  expect(dealt(game, recovering)).toBe(0);
  expect(dealt(game, other)).toBe(4);
});
