import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const body: AcClashCard = {
  id: "mix-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const blank: AcActionCard = {
  id: "mix-blank",
  name: "Blank",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const shared: AcActionCard = {
  ...blank,
  id: "mix-shared",
  name: "Shared Shield",
  effects: [
    { type: "preventNextGlobalDamage", amount: 3, damageType: "any", duration: "endOfTurn" },
  ],
};
const local: AcActionCard = {
  ...blank,
  id: "mix-local",
  effects: [
    {
      type: "preventNextDamage",
      amount: 3,
      damageType: "non-clash",
      duration: "endOfTurn",
      target,
    },
  ],
};
const full: AcActionCard = {
  ...blank,
  id: "mix-full",
  effects: [{ type: "grantProtection", damageType: "non-clash", duration: "endOfTurn", target }],
};
const bonus: AcActionCard = {
  ...full,
  id: "mix-bonus",
  name: "Absorb",
  effects: [
    {
      type: "grantProtection",
      damageType: "non-clash",
      duration: "endOfTurn",
      target,
      preventedDamageStatBonus: { attack: 1, defense: 1 },
    },
  ],
};
const damage: AcActionCard = {
  ...blank,
  id: "mix-damage",
  effects: [{ type: "dealDamage", amount: 4, damageType: "non-clash", target }],
};
const one: AcActionCard = {
  ...damage,
  id: "mix-one",
  effects: [{ type: "dealDamage", amount: 1, damageType: "non-clash", target }],
};
const heavy: AcActionCard = {
  ...damage,
  id: "mix-heavy",
  effects: [{ type: "dealDamage", amount: 8, damageType: "non-clash", target }],
};
const narrow: AcActionCard = {
  ...shared,
  id: "mix-narrow",
  name: "Narrow Shield",
  effects: [
    { type: "preventNextGlobalDamage", amount: 3, damageType: "non-clash", duration: "endOfTurn" },
  ],
};
const short: AcActionCard = {
  ...local,
  id: "mix-short",
  effects: [
    {
      type: "preventNextDamage",
      target,
      amount: 2,
      damageType: "any",
      duration: "endOfNextClashThisTurn",
    },
  ],
};
function fixture() {
  return Spec.fromFixture({
    definitions: [body, blank, shared, local, full, bonus, damage, one, heavy, narrow, short],
    playerOne: {
      hand: [shared, local, full, bonus, damage, one, heavy, narrow, short],
      deck: [blank, blank],
    },
    playerTwo: { clash: [body], deck: [blank, blank] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function cast(g: Spec, card: AcActionCard, chooseTarget = true) {
  g.playerOne.play(card, chooseTarget ? g.playerTwo.at(body, "clash") : undefined);
  settle(g);
}
function pick(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected ordering choice");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
function remainingLocal(g: Spec) {
  return g.playerTwo.at(body, "clash").temporaryMods.find((m) => m.damageBarrier)?.damageBarrier
    ?.remaining;
}
function setup(extra = local, hit = damage) {
  const g = fixture();
  cast(g, shared, false);
  cast(g, extra);
  cast(g, hit);
  return g;
}
it("the affected controller can spend the local barrier first and preserve the shared total", () => {
  const g = setup();
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  expect(remainingLocal(g)).toBe(3);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
  pick(g, "Prevent next 3 non-clash damage");
  expect(remainingLocal(g)).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("the affected controller can spend the shared barrier first", () => {
  const g = setup();
  pick(g, "Shared Shield: prevent next 3 any damage");
  expect(remainingLocal(g)).toBe(2);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
});
it("a one-point event can preserve the whole unchosen barrier", () => {
  const g = setup(local, one);
  pick(g, "Shared Shield: prevent next 3 any damage");
  expect(remainingLocal(g)).toBe(3);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
});
it("full protection can preserve the shared finite barrier", () => {
  const g = setup(full);
  pick(g, "Damage protection");
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
});
it("the affected player may spend a shared finite barrier before ordinary full protection", () => {
  const g = setup(full);
  pick(g, "Shared Shield: prevent next 3 any damage");
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
});
it("bonus prevention receives only the damage remaining after the chosen shared barrier", () => {
  const g = setup(bonus);
  pick(g, "Shared Shield: prevent next 3 any damage");
  expect(g.atk(g.playerTwo.at(body, "clash"))).toBe(3);
  expect(g.dfn(g.playerTwo.at(body, "clash"))).toBe(11);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("choosing bonus prevention first grants the full bonus and preserves the shared pool", () => {
  const g = setup(bonus);
  pick(g, "Absorb");
  expect(g.atk(g.playerTwo.at(body, "clash"))).toBe(6);
  expect(g.dfn(g.playerTwo.at(body, "clash"))).toBe(14);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(3);
});
it("different shared damage scopes can be ordered to preserve future protection", () => {
  const g = fixture();
  cast(g, shared, false);
  cast(g, narrow, false);
  cast(g, one);
  pick(g, "Narrow Shield: prevent next 3 non-clash damage");
  expect(g.state.sharedDamageBarriers.map((b) => b.remaining)).toEqual([3, 2]);
});
it("a saved ordering choice resolves only the loaded copy's damage", () => {
  const original = setup();
  const g = Spec.fromState(structuredClone(original.state));
  pick(g, "Shared Shield: prevent next 3 any damage");
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(remainingLocal(g)).toBe(2);
  expect(original.state.sharedDamageBarriers[0].remaining).toBe(3);
  expect(remainingLocal(original)).toBe(3);
});
it("rejects incorrect actors and unsupported ordering choices atomically", () => {
  const g = setup();
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected choice");
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: c.options[0].id,
  });
  g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "missing" });
  expect(g.state).toEqual(before);
});
it("when every finite barrier must be spent, no redundant ordering choice is required", () => {
  const g = setup(local, heavy);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(remainingLocal(g)).toBe(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(2);
});
it("public prevention logs follow the accepted ordering and actual amounts", () => {
  const g = fixture();
  cast(g, shared, false);
  cast(g, local);
  const first = g.state.moveLog.length;
  cast(g, damage);
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toHaveLength(0);
  pick(g, "Shared Shield: prevent next 3 any damage");
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toMatchObject([
    { public: true, message: "Shared Shield prevents 3 non-clash damage to Body." },
    { public: true, message: "Body prevents 1 non-clash damage." },
  ]);
});

it("local barriers with different scopes can preserve the unchosen barrier", () => {
  const g = fixture();
  cast(g, local);
  cast(g, short);
  cast(g, one);
  pick(g, "Prevent next 2 any damage");
  const barriers = g.playerTwo
    .at(body, "clash")
    .temporaryMods.flatMap((m) => (m.damageBarrier ? [m.damageBarrier.remaining] : []));
  expect(barriers).toEqual([3, 1]);
});
it("ordinary full protection can preserve a local finite barrier", () => {
  const g = fixture();
  cast(g, local);
  cast(g, full);
  cast(g, damage);
  pick(g, "Damage protection");
  expect(remainingLocal(g)).toBe(3);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
});
it("local finite prevention can precede ordinary full protection", () => {
  const g = fixture();
  cast(g, local);
  cast(g, full);
  cast(g, damage);
  pick(g, "Prevent next 3 non-clash damage");
  expect(remainingLocal(g)).toBe(0);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
});
it("a saved second ordering choice retains the first shared selection without early spending", () => {
  const original = fixture();
  cast(original, shared, false);
  cast(original, local);
  cast(original, bonus);
  cast(original, damage);
  pick(original, "Shared Shield: prevent next 3 any damage");
  expect(original.state.pendingChoices).toHaveLength(1);
  expect(original.state.sharedDamageBarriers[0].remaining).toBe(3);
  expect(remainingLocal(original)).toBe(3);
  const g = Spec.fromState(structuredClone(original.state));
  pick(g, "Absorb");
  expect(g.atk(g.playerTwo.at(body, "clash"))).toBe(3);
  expect(remainingLocal(g)).toBe(3);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
  expect(original.state.sharedDamageBarriers[0].remaining).toBe(3);
});
