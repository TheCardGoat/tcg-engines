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
const pool: AcActionCard = {
  id: "global-combat-pool",
  name: "Shared Shield",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    { type: "preventNextGlobalDamage", amount: 3, damageType: "clash", duration: "endOfTurn" },
  ],
};
function settle(g: Spec) {
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function setup(
  amount = 3,
  one = first,
  two = second,
  body = attacker,
  pools = 1,
  extra: readonly AcEffect[] = [],
  source?: Extract<AcEffect, { type: "preventNextGlobalDamage" }>["source"],
) {
  const action: AcActionCard = {
    ...pool,
    effects: [
      ...extra,
      {
        type: "preventNextGlobalDamage",
        amount,
        damageType: "clash",
        duration: "endOfTurn",
        source,
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, one, two, action],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: Array.from({ length: pools }, () => action),
    },
    playerTwo: { contender: hero, health: 20, clash: [one, two] },
  });
  for (let i = 0; i < pools; i++) {
    g.playerOne.play(action);
    settle(g);
  }
  g.playerOne.attack(body, g.playerTwo.contender());
  settle(g);
  g.playerTwo.obstruct([one, two]);
  g.clashToDamage();
  return g;
}
function choose(g: Spec, division: Record<string, number>) {
  const choice = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, division });
}
function dealt(g: Spec, card: AcClashCard, side: "playerOne" | "playerTwo" = "playerTwo") {
  return g.state.damageDealtBySourceThisTurn[g[side].at(card, "clash").instanceId] ?? 0;
}
it("reserves a shared total among recipients before choosing simultaneous sources", () => {
  const g = setup();
  const target = g.playerOne.at(attacker, "clash").instanceId;
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "division",
    total: 3,
    playerId: "player-one",
  });
  choose(g, { [target]: 3 });
  expect(g.state.pendingChoices[0]).toMatchObject({
    total: 3,
    sharedClashPrevention: { targetId: target },
  });
  expect(dealt(g, first)).toBe(0);
  expect(dealt(g, attacker, "playerOne")).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
  choose(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 1,
    [g.playerTwo.at(second, "clash").instanceId]: 2,
  });
  expect(dealt(g, first)).toBe(1);
  expect(dealt(g, second)).toBe(2);
  expect(dealt(g, attacker, "playerOne")).toBe(2);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(g.state.clash).toBeNull();
});
it("can split prevention across opposing sides without duplicating the shared amount", () => {
  const g = setup();
  choose(g, {
    [g.playerOne.at(attacker, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  choose(g, { [g.playerTwo.at(first, "clash").instanceId]: 2 });
  expect(dealt(g, first)).toBe(0);
  expect(dealt(g, second)).toBe(4);
  expect(dealt(g, attacker, "playerOne")).toBe(1);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("rejects invalid recipient and source allocations atomically", () => {
  const g = setup();
  const target = g.playerOne.at(attacker, "clash").instanceId;
  for (let stage = 0; stage < 2; stage++) {
    const choice = g.state.pendingChoices[0];
    const before = structuredClone(g.state);
    if (choice.kind !== "division") throw new Error("Expected shared allocation");
    const id = choice.candidates[0];
    const invalid: Record<string, number>[] = [
      {},
      { unknown: 3 },
      { [id]: -1 },
      { [id]: 1.5 },
      { [id]: 1 },
    ];
    for (const division of invalid) {
      g.fail({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, division });
      expect(g.state).toEqual(before);
    }
    g.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: choice.id,
      division: { [id]: 3 },
    });
    expect(g.state).toEqual(before);
    if (!stage) choose(g, { [target]: 3 });
  }
  const choice = g.state.pendingChoices[0];
  g.fail({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    division: { [g.playerTwo.at(first, "clash").instanceId]: 3 },
  });
});
it("saves either pending allocation stage and resumes the damage once", () => {
  const original = setup();
  const copy = Spec.fromState(structuredClone(original.state));
  choose(copy, { [copy.playerOne.at(attacker, "clash").instanceId]: 3 });
  const resumed = Spec.fromState(structuredClone(copy.state));
  choose(resumed, { [resumed.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(dealt(resumed, first)).toBe(2);
  expect(dealt(resumed, second)).toBe(1);
  expect(resumed.state.clash).toBeNull();
  expect(original.state.pendingChoices).toHaveLength(1);
  expect(copy.state.pendingChoices).toHaveLength(1);
  expect(original.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("a sufficiently large shared pool covers the full simultaneous batch automatically", () => {
  const g = setup(10);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.clash).toBeNull();
  expect(dealt(g, first)).toBe(0);
  expect(dealt(g, second)).toBe(0);
  expect(dealt(g, attacker, "playerOne")).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
});
it("the earlier Superspeed tier spends prevention before reserving the normal tier", () => {
  const fast = { ...first, keywords: ["superspeed"] as const };
  const g = setup(3, fast);
  expect(dealt(g, fast)).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
  expect(g.state.pendingChoices[0]).toMatchObject({ total: 1 });
  choose(g, { [g.playerOne.at(attacker, "clash").instanceId]: 1 });
  expect(dealt(g, second)).toBe(3);
  expect(dealt(g, attacker, "playerOne")).toBe(2);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("overlapping shared pools reserve residual recipient and source damage", () => {
  const g = setup(3, first, second, attacker, 2);
  const target = g.playerOne.at(attacker, "clash").instanceId;
  choose(g, { [target]: 3 });
  choose(g, { [g.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([3, 3]);
  choose(g, { [target]: 3 });
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(dealt(g, first)).toBe(0);
  expect(dealt(g, second)).toBe(0);
  expect(dealt(g, attacker, "playerOne")).toBe(2);
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([0, 0]);
});

it("local barriers reduce incoming damage before reserving the shared pool", () => {
  const g = setup(3, first, second, attacker, 1, [
    {
      type: "preventNextDamage",
      amount: 6,
      damageType: "clash",
      duration: "endOfTurn",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "friendly" },
    },
  ]);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(dealt(g, first)).toBe(0);
  expect(dealt(g, second)).toBe(0);
  expect(dealt(g, attacker, "playerOne")).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
  expect(
    g.playerOne.at(attacker, "clash").temporaryMods.find((m) => m.damageBarrier)?.damageBarrier
      ?.remaining,
  ).toBe(0);
});
it("shared source allocation can stop Necrotic and Recover from prevented damage", () => {
  const necrotic: AcClashCard = {
    ...first,
    keywords: ["necrotic", "recover"],
    keywordValues: { recover: 2 },
  };
  const g = setup(2, necrotic);
  choose(g, { [g.playerOne.at(attacker, "clash").instanceId]: 2 });
  choose(g, { [g.playerTwo.at(necrotic, "clash").instanceId]: 2 });
  expect(g.playerOne.at(attacker, "clash").zone).toBe("clash");
  expect(dealt(g, necrotic)).toBe(0);
  expect(g.playerTwo.health()).toBe(20);
});
it("Breakthrough spends the pool remaining after its allocated simultaneous batch", () => {
  const body: AcClashCard = { ...attacker, attack: 10, keywords: ["breakthrough"] };
  const g = setup(30, { ...first, defense: 2 }, { ...second, defense: 2 }, body);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(18);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(dealt(g, body, "playerOne")).toBe(2);
});
it("the pool controller chooses recipients and the protected controller chooses sources", () => {
  const counter: AcActionCard = { ...pool, subtype: "quick", counterTags: ["counter-attack"] };
  const g = Spec.fromFixture({
    definitions: [hero, attacker, first, second, counter],
    playerOne: { contender: hero, clash: [attacker] },
    playerTwo: { contender: hero, clash: [first, second], hand: [counter] },
  });
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.respond(counter);
  settle(g);
  g.playerTwo.obstruct([first, second]);
  g.clashToDamage();
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  choose(g, { [g.playerOne.at(attacker, "clash").instanceId]: 3 });
  expect(g.state.pendingChoices[0].playerId).toBe("player-one");
  choose(g, { [g.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(dealt(g, first)).toBe(2);
  expect(dealt(g, second)).toBe(1);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});

it("an opposing-Clash source restriction excludes the caster's outgoing damage from allocation", () => {
  const g = setup(3, first, second, attacker, 1, [], {
    cardTypes: ["clash"],
    controller: "opponent",
  });
  const target = g.playerOne.at(attacker, "clash").instanceId;
  expect(g.state.pendingChoices[0]).toMatchObject({
    total: 3,
    sharedClashPrevention: { targetId: target },
  });
  choose(g, { [g.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(dealt(g, first)).toBe(2);
  expect(dealt(g, second)).toBe(1);
  expect(dealt(g, attacker, "playerOne")).toBe(2);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("a friendly-source barrier applies to the caster's damage and leaves opposing damage alone", () => {
  const g = setup(3, first, second, attacker, 1, [], {
    cardTypes: ["clash"],
    controller: "friendly",
  });
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(dealt(g, first)).toBe(2);
  expect(dealt(g, second)).toBe(4);
  expect(dealt(g, attacker, "playerOne")).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
});
it("a source-type restriction does not spend prevention on ineligible Clash cards", () => {
  const g = setup(3, first, second, attacker, 1, [], {
    cardTypes: ["contender"],
    controller: "any",
  });
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(dealt(g, first)).toBe(2);
  expect(dealt(g, second)).toBe(4);
  expect(dealt(g, attacker, "playerOne")).toBe(2);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("source eligibility survives saving the pending damage tier", () => {
  const original = setup(3, first, second, attacker, 1, [], {
    cardTypes: ["clash"],
    controller: "opponent",
  });
  const g = Spec.fromState(structuredClone(original.state));
  choose(g, { [g.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(dealt(g, attacker, "playerOne")).toBe(2);
  expect(dealt(g, second)).toBe(1);
  expect(original.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("filtered and unfiltered pools reserve only eligible residual damage", () => {
  const g = setup(
    3,
    first,
    second,
    attacker,
    1,
    [
      {
        type: "preventNextGlobalDamage",
        amount: 3,
        damageType: "clash",
        duration: "endOfTurn",
      },
    ],
    { cardTypes: ["clash"], controller: "opponent" },
  );
  choose(g, { [g.playerOne.at(attacker, "clash").instanceId]: 3 });
  choose(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(dealt(g, first)).toBe(0);
  expect(dealt(g, second)).toBe(0);
  expect(dealt(g, attacker, "playerOne")).toBe(2);
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([0, 0]);
});
