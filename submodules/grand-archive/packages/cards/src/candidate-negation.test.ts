import { it, expect } from "vitest";
import { answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  chainsOfAbsolution,
  electrostaticDischarge,
  spellbreakingClash,
  smokeOut,
  trustySteed,
  giantTortoise,
  tributaryStifle,
  flickeringCinder,
  woodlandSquirrels,
  trainingSword,
  fatestoneOfUnrelenting,
} from "./testing/review-set.ts";

function ready(card: typeof chainsOfAbsolution, level = 0) {
  const scenario = cardScenario(card, {
    reserve: 6,
    level,
    firstPlayer: "playerTwo",
    zones: { field: [trainingSword], hand: [card] },
    opponent: { hand: [flickeringCinder, flickeringCinder, fatestoneOfUnrelenting, ...copies(10)] },
  });
  const { p, q, game } = scenario;
  const payment = (n: number) =>
    q
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, n)
      .map(({ objectId }) => ({ kind: "card" as const, cardId: objectId }));
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  const spell = q.cards(flickeringCinder, { zone: "hand" })[0]!;
  const target = () => ({ "target-stack-item": [game.state.stack.at(-1)!.id] });
  const aim = (victim = hero) => ({ "target-1": [victim.objectId] });
  function cast(victim = hero) {
    q.activate(spell, { reservePayment: payment(1), targets: aim(victim) });
    q.pass();
  }
  function enter() {
    q.activate(fatestoneOfUnrelenting, { reservePayment: payment(2) });
    q.pass();
    p.pass();
    answerDecision(game, "announce-triggered-ability", { targets: aim() });
    q.pass();
  }
  return { ...scenario, hero, foe, payment, spell, aim, target, cast, enter };
}

for (const level of [6, 7]) {
  it(`Chains of Absolution taxes only matching cards of the affected owner at level ${level}`, () => {
    const { q, game, hero, object, spell, cast, activateFor, payment, aim, target } = ready(
      chainsOfAbsolution,
      level,
    );
    cast();
    activateFor(chainsOfAbsolution, 2, { targets: target() });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(0);
    expect(object(spell).zone).toBe(level === 7 ? "banishment" : "graveyard");
    const more = q.cards(flickeringCinder, { zone: "hand" })[0]!;
    const before = game.state;
    expect(() =>
      q.activate(more, { targets: aim(), reservePayment: payment(level === 7 ? 1 : 5) }),
    ).toThrow();
    expect(game.state).toEqual(before);
    q.activate(more, { targets: aim(), reservePayment: payment(level === 7 ? 5 : 1) });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(1);
  });
}

for (const enabled of [false, true]) {
  for (const n of [0, 1, 3]) {
    it(`Discharge counts only Arcane cards in banishment, count=${n} empowered=${enabled}`, () => {
      const boost = entryConditionResponse("empower-discharge", {
        kind: "keyword-action",
        action: "empower",
        amount: 2,
      });
      const { p, q, game, object, activateFor } = cardScenario(electrostaticDischarge, {
        reserve: 3,
        zones: {
          hand: [boost, electrostaticDischarge],
          banishment: [...copies(n, spellbreakingClash), woodlandSquirrels],
        },
        opponent: { hand: [woodlandSquirrels, flickeringCinder] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      if (enabled) {
        p.activate(boost);
        passEffectsStack(game);
      }
      p.pass();
      q.activate(flickeringCinder, {
        targets: { "target-1": [hero.objectId] },
        reservePayment: [{ kind: "card", cardId: q.card(woodlandSquirrels).objectId }],
      });
      q.pass();
      activateFor(electrostaticDischarge, 2, {
        targets: { "target-stack-item": [game.state.stack[0]!.id] },
      });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(n === 0 ? 1 : 0);
      expect(object(foe).damage).toBe(enabled ? n : 0);
    });
  }
}

for (const accept of [true, false]) {
  for (const trigger of [true, false]) {
    it(`Spellbreaking Clash handles Spell ${trigger ? "triggers" : "activations"} after save/load, paid=${accept}`, () => {
      const { p, game, hero, cast, enter, target, payment, activateFor } =
        ready(spellbreakingClash);
      if (trigger) enter();
      else cast();
      const sword = p.card(trainingSword);
      activateFor(spellbreakingClash, 1, { targets: target(), costSelections: [[sword.objectId]] });
      passEffectsStack(game);
      const restored = resumeScenario(game);
      answerDecision(
        restored.game,
        "resolve-effect-payment",
        accept ? { reservePayment: payment(3) } : false,
      );
      passEffectsStack(restored.game);
      expect(restored.object(sword).states.has("rested")).toBe(true);
      expect(restored.object(sword).counters.buff ?? 0).toBe(accept ? 0 : 3);
      expect(restored.object(hero).damage).toBe(Number(accept));
    });
  }
  it(`Tributary Stifle targets the entry trigger, paid=${accept}`, () => {
    const { p, game, hero, object, enter, target, payment, activateFor } = ready(tributaryStifle);
    enter();
    activateFor(tributaryStifle, 1, { targets: target() });
    passEffectsStack(game);
    expect(game.state.decision?.playerId).not.toBe(p.id);
    expect(() =>
      answerDecision(game, "resolve-effect-payment", { reservePayment: payment(3) }),
    ).toThrow();
    answerDecision(game, "resolve-effect-payment", accept ? { reservePayment: payment(4) } : false);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(Number(accept));
  });
}
it("Spellbreaking Clash cannot select a Spell targeting an opposing unit", () => {
  const { p, foe, cast, target, pay, game } = ready(spellbreakingClash);
  cast(foe);
  const sword = p.card(trainingSword);
  const before = game.state;
  expect(() =>
    p.activate(spellbreakingClash, {
      targets: target(),
      costSelections: [[sword.objectId]],
      reservePayment: pay(1),
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
});

// Index ruling, 2026-12-18. A trigger must itself be a Spell.
for (const trigger of [true, false]) {
  it(`Spellbreaking Clash rejects a non-Spell ${trigger ? "trigger" : "activation"} aimed at our unit`, () => {
    const source = trigger ? trustySteed : smokeOut;
    const { p, game, activateFor, object, pay, stat } = cardScenario(spellbreakingClash, {
      reserve: 6,
      zones: { field: [giantTortoise, trainingSword], hand: [source, spellbreakingClash] },
    });
    const ally = p.card(giantTortoise);
    const sword = p.card(trainingSword);
    expect(stat(ally, "power")).toBe(1);
    const targets = { "target-1": [ally.objectId] };
    if (trigger) {
      activateFor(source, 4);
      passEffectsStack(game);
      answerDecision(game, "announce-triggered-ability", { targets });
    } else {
      activateFor(source, 1, { targets });
    }
    const before = game.state;
    const item = game.state.stack.at(-1)!;
    expect(item.kind).toBe(trigger ? "triggered-ability" : "card-activation");
    expect(() =>
      p.activate(spellbreakingClash, {
        targets: { "target-stack-item": [item.id] },
        costSelections: [[sword.objectId]],
        reservePayment: pay(1),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    passEffectsStack(game);
    expect(object(sword).states.has("rested")).toBe(false);
    expect(stat(ally, "power")).toBe(trigger ? 3 : 1);
    expect(object(ally).temporaryDamage).toBe(trigger ? 0 : 1);
  });
}
