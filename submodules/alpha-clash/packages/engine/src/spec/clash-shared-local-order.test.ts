import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "tier-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "tier-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 10,
};
const first: AcClashCard = { ...body, id: "tier-first", name: "First", attack: 2 };
const second: AcClashCard = { ...first, id: "tier-second", name: "Second" };
const pool: AcActionCard = {
  id: "tier-pool",
  name: "Shared Shield",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    { type: "preventNextGlobalDamage", amount: 3, damageType: "clash", duration: "endOfTurn" },
  ],
};
const shield: AcActionCard = {
  ...pool,
  id: "tier-shield",
  effects: [
    {
      type: "preventNextDamage",
      amount: 3,
      damageType: "clash",
      duration: "endOfTurn",
      target: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["clash"],
        controller: "friendly",
        chosen: true,
      },
    },
  ],
};
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function setup(one = first, two = second, extra: AcActionCard[] = [], useLocal = true) {
  const g = Spec.fromFixture({
    definitions: [hero, body, one, two, pool, shield, ...extra],
    playerOne: { contender: hero, clash: [body], hand: [pool, shield, ...extra] },
    playerTwo: { contender: hero, clash: [one, two] },
  });
  g.playerOne.play(pool);
  settle(g);
  if (useLocal) {
    g.playerOne.play(shield, g.playerOne.at(body, "clash"));
    settle(g);
  }
  for (const card of extra) {
    g.playerOne.play(
      card,
      card.effects?.some((effect) => effect.type === "preventNextDamage")
        ? g.playerOne.at(body, "clash")
        : undefined,
    );
    settle(g);
  }
  g.playerOne.attack(body, g.playerTwo.contender());
  settle(g);
  g.playerTwo.obstruct([one, two]);
  g.clashToDamage();
  return g;
}
function order(g: Spec, optionId: "shared" | "local") {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function divide(g: Spec, division: Record<string, number>) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, division });
}
function localLeft(g: Spec) {
  return g.playerOne.at(body, "clash").temporaryMods.find((m) => m.damageBarrier)?.damageBarrier
    ?.remaining;
}
function damage(g: Spec, card: AcClashCard) {
  return g.state.damageDealtBySourceThisTurn[g.playerTwo.at(card, "clash").instanceId] ?? 0;
}
it("chooses precedence before reserving or spending either simultaneous barrier", () => {
  const g = setup();
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "option",
    playerId: "player-one",
    sharedClashBarrierOrder: { targetId: g.playerOne.at(body, "clash").instanceId },
  });
  expect(localLeft(g)).toBe(3);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
  expect(damage(g, first)).toBe(0);
  expect(damage(g, second)).toBe(0);
});
it("shared-first reservation preserves the residual local amount across sources", () => {
  const g = setup();
  order(g, "shared");
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "division",
    total: 3,
    sharedClashPrevention: { targetId: g.playerOne.at(body, "clash").instanceId },
  });
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  expect(g.state.clash).toBeNull();
  expect(localLeft(g)).toBe(2);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(damage(g, first)).toBe(0);
  expect(damage(g, second)).toBe(0);
});
it("local-first reservation preserves the residual shared amount", () => {
  const g = setup();
  order(g, "local");
  expect(g.state.pendingChoices[0]).toMatchObject({
    kind: "division",
    total: 3,
    prevention: { targetId: g.playerOne.at(body, "clash").instanceId },
  });
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  expect(g.state.clash).toBeNull();
  expect(localLeft(g)).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
});
it("can save both the precedence choice and the later source allocation", () => {
  const original = setup();
  const g = Spec.fromState(structuredClone(original.state));
  order(g, "shared");
  const loaded = Spec.fromState(structuredClone(g.state));
  divide(loaded, {
    [loaded.playerTwo.at(first, "clash").instanceId]: 1,
    [loaded.playerTwo.at(second, "clash").instanceId]: 2,
  });
  expect(localLeft(loaded)).toBe(2);
  expect(loaded.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(localLeft(original)).toBe(3);
  expect(localLeft(g)).toBe(3);
  expect(original.state.pendingChoices).toHaveLength(1);
  expect(g.state.pendingChoices).toHaveLength(1);
});
it("rejects wrong actors and unsupported precedence without changing the damage batch", () => {
  const g = setup();
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "shared" });
  g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "unknown" });
  expect(g.state).toEqual(before);
});
it("a zero-damage source receives no reservation", () => {
  const zero = { ...first, attack: 0 };
  const g = setup(zero);
  order(g, "shared");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.clash).toBeNull();
  expect(localLeft(g)).toBe(3);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
  expect(damage(g, zero)).toBe(0);
  expect(damage(g, second)).toBe(0);
});
it("each Superspeed tier chooses against only the remaining barriers", () => {
  const fast: AcClashCard = { ...first, keywords: ["superspeed"] };
  const g = setup(fast);
  order(g, "local");
  expect(localLeft(g)).toBe(1);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "option" });
  order(g, "shared");
  expect(g.state.clash).toBeNull();
  expect(localLeft(g)).toBe(1);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
  expect(damage(g, fast)).toBe(0);
  expect(damage(g, second)).toBe(0);
});
it("multiple Superspeed sources allocate the earlier tier before normal-tier cleanup", () => {
  const fast: AcClashCard = { ...first, keywords: ["superspeed"] };
  const other: AcClashCard = { ...second, keywords: ["superspeed"] };
  const g = setup(fast, other);
  order(g, "shared");
  divide(g, {
    [g.playerTwo.at(fast, "clash").instanceId]: 2,
    [g.playerTwo.at(other, "clash").instanceId]: 1,
  });
  expect(g.state.clash).toBeNull();
  expect(localLeft(g)).toBe(2);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("public spending logs follow the reserved order for each source", () => {
  const g = setup();
  const start = g.state.moveLog.length;
  order(g, "shared");
  expect(g.state.moveLog.slice(start).filter((e) => e.type === "effect.prevent")).toHaveLength(0);
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 1,
    [g.playerTwo.at(second, "clash").instanceId]: 2,
  });
  expect(g.state.moveLog.slice(start).filter((e) => e.type === "effect.prevent")).toMatchObject([
    { public: true, message: "Shared Shield prevents 1 clash damage to Body." },
    { public: true, message: "Body prevents 1 clash damage with its finite barrier." },
    { public: true, message: "Shared Shield prevents 2 clash damage to Body." },
  ]);
});

const secondShield: AcActionCard = {
  ...shield,
  id: "second-local-shield",
  name: "Second Local Shield",
};
const secondPool: AcActionCard = {
  ...pool,
  id: "second-shared-shield",
  name: "Second Shared Shield",
};
function nextBarrier(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function localAmounts(g: Spec) {
  return g.playerOne
    .at(body, "clash")
    .temporaryMods.flatMap((mod) => (mod.damageBarrier ? [mod.damageBarrier.remaining] : []));
}
it("interleaves local, shared, and another local barrier across simultaneous sources", () => {
  const g = setup({ ...first, attack: 4 }, { ...second, attack: 4 }, [secondShield]);
  const localIds =
    g.state.pendingChoices[0].kind === "option"
      ? g.state.pendingChoices[0].options
          .filter((o) => o.id.startsWith("barrier-"))
          .map((o) => o.id)
      : [];
  expect(localIds).toHaveLength(2);
  nextBarrier(g, localIds[0]);
  divide(g, { [g.playerTwo.at(first, "clash").instanceId]: 3 });
  nextBarrier(g, g.state.sharedDamageBarriers[0].id);
  divide(g, { [g.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(g.state.clash).toBeNull();
  expect(localAmounts(g)).toEqual([0, 1]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(damage(g, first)).toBe(0);
  expect(damage(g, second)).toBe(0);
});
it("can preserve either local barrier by applying a shared pool and the other local first", () => {
  const g = setup(first, second, [secondShield]);
  const c = g.state.pendingChoices[0];
  const localIds =
    c.kind === "option"
      ? c.options.filter((o) => o.id.startsWith("barrier-")).map((o) => o.id)
      : [];
  nextBarrier(g, g.state.sharedDamageBarriers[0].id);
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  nextBarrier(g, localIds[1]);
  expect(g.state.clash).toBeNull();
  expect(localAmounts(g)).toEqual([3, 2]);
});
it("interleaves shared, local, and another shared pool", () => {
  const g = setup({ ...first, attack: 4 }, { ...second, attack: 4 }, [secondPool]);
  nextBarrier(g, g.state.sharedDamageBarriers[1].id);
  divide(g, { [g.playerTwo.at(first, "clash").instanceId]: 3 });
  const c = g.state.pendingChoices[0];
  const local =
    c.kind === "option" ? c.options.find((o) => o.id.startsWith("barrier-"))?.id : undefined;
  expect(local).toBeDefined();
  nextBarrier(g, local ?? "missing");
  divide(g, { [g.playerTwo.at(second, "clash").instanceId]: 3 });
  expect(g.state.clash).toBeNull();
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([1, 0]);
  expect(localLeft(g)).toBe(0);
});
it("saves the next-barrier choice with its completed source reservation", () => {
  const original = setup(first, second, [secondShield]);
  nextBarrier(original, original.state.sharedDamageBarriers[0].id);
  divide(original, {
    [original.playerTwo.at(first, "clash").instanceId]: 2,
    [original.playerTwo.at(second, "clash").instanceId]: 1,
  });
  const g = Spec.fromState(structuredClone(original.state));
  const c = g.state.pendingChoices[0];
  const local =
    c.kind === "option" ? c.options.find((o) => o.id.startsWith("barrier-"))?.id : undefined;
  nextBarrier(g, local ?? "missing");
  expect(g.state.clash).toBeNull();
  expect(localAmounts(g)).toEqual([2, 3]);
  expect(original.state.pendingChoices).toHaveLength(1);
  expect(original.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("rejects wrong actors, unknown ids, and a previously selected barrier", () => {
  const g = setup(first, second, [secondShield]);
  nextBarrier(g, g.state.sharedDamageBarriers[0].id);
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "barrier-0" });
  g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "unknown" });
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: g.state.sharedDamageBarriers[0].id,
  });
  expect(g.state).toEqual(before);
});

it("rechecks eligible residual sources before offering a shared pool", () => {
  const onlyFirst: AcActionCard = {
    ...secondPool,
    effects: [
      {
        type: "preventNextGlobalDamage",
        amount: 3,
        damageType: "clash",
        duration: "endOfTurn",
        source: { cardTypes: ["contender"] },
      },
    ],
  };
  const g = setup(first, second, [onlyFirst, secondShield]);
  const ineligible = g.state.sharedDamageBarriers[1].id;
  expect(
    g.state.pendingChoices[0].kind === "option" &&
      g.state.pendingChoices[0].options.some((o) => o.id === ineligible),
  ).toBe(false);
  nextBarrier(g, g.state.sharedDamageBarriers[0].id);
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  const c = g.state.pendingChoices[0];
  const local =
    c.kind === "option" ? c.options.find((o) => o.id.startsWith("barrier-"))?.id : undefined;
  nextBarrier(g, local ?? "missing");
  expect(g.state.clash).toBeNull();
  expect(g.state.sharedDamageBarriers[1].remaining).toBe(3);
});
it("chooses a fresh mixed order in the later Superspeed tier", () => {
  const g = setup({ ...first, keywords: ["superspeed"] }, second, [secondShield]);
  nextBarrier(g, g.state.sharedDamageBarriers[0].id);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
  const c = g.state.pendingChoices[0];
  expect(c).toMatchObject({
    kind: "option",
    mixedClashBarrierOrder: { targetId: g.playerOne.at(body, "clash").instanceId },
  });
  const local =
    c.kind === "option" ? c.options.find((o) => o.id.startsWith("barrier-"))?.id : undefined;
  nextBarrier(g, local ?? "missing");
  expect(g.state.clash).toBeNull();
  expect(localAmounts(g)).toEqual([1, 3]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
});
it("public logs spend interleaved pools in the chosen order for each source", () => {
  const g = setup({ ...first, attack: 4 }, { ...second, attack: 4 }, [secondPool]);
  const start = g.state.moveLog.length;
  nextBarrier(g, g.state.sharedDamageBarriers[1].id);
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  const c = g.state.pendingChoices[0];
  const local =
    c.kind === "option" ? c.options.find((o) => o.id.startsWith("barrier-"))?.id : undefined;
  nextBarrier(g, local ?? "missing");
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 1,
    [g.playerTwo.at(second, "clash").instanceId]: 2,
  });
  expect(
    g.state.moveLog
      .slice(start)
      .filter((e) => e.type === "effect.prevent")
      .map((e) => e.message),
  ).toEqual([
    "Second Shared Shield prevents 2 clash damage to Body.",
    "Body prevents 1 clash damage with its finite barrier.",
    "Shared Shield prevents 1 clash damage to Body.",
    "Second Shared Shield prevents 1 clash damage to Body.",
    "Body prevents 2 clash damage with its finite barrier.",
    "Shared Shield prevents 1 clash damage to Body.",
  ]);
});

it("orders two shared pools with different damage scopes without local protection", () => {
  const anyPool: AcActionCard = {
    ...secondPool,
    effects: [
      { type: "preventNextGlobalDamage", amount: 3, damageType: "any", duration: "endOfTurn" },
    ],
  };
  const g = setup(first, second, [anyPool], false);
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "option", playerId: "player-one" });
  nextBarrier(g, g.state.sharedDamageBarriers[1].id);
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  expect(g.state.clash).toBeNull();
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([2, 0]);
  expect(damage(g, first)).toBe(0);
  expect(damage(g, second)).toBe(0);
});
it("equivalent shared pools retain automatic ordering without extra prompts", () => {
  const g = setup(first, second, [secondPool], false);
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "division", total: 3 });
  divide(g, {
    [g.playerTwo.at(first, "clash").instanceId]: 2,
    [g.playerTwo.at(second, "clash").instanceId]: 1,
  });
  expect(g.state.clash).toBeNull();
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([0, 2]);
});
