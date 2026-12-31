import { it, expect } from "vitest";
import {
  advanceToMain,
  advanceToPhase,
  answerDecision,
  declareResolvedAttack,
  passEffectsStack,
} from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  arclightOnslaught,
  blitzMage,
  leviathanIrruption,
  lucanReactiveGenerator,
  nippingKicker,
  trainingSword,
  powercell,
  prismaticBolt,
  stratumAffluentHeights,
  surgingAllegro,
} from "./testing/review-set.ts";

it("Lucan accepts one controlled static counter for an Arcane card only", () => {
  const seed = entryConditionResponse("static-fixture", {
    kind: "add-counter",
    counter: "static",
    subject: {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "type", oneOf: ["CHAMPION"] } },
    },
    amount: 2,
  });
  const { p, q, game, object } = cardScenario(lucanReactiveGenerator, {
    reserve: 3,
    zones: {
      field: [lucanReactiveGenerator],
      hand: [seed, surgingAllegro, prismaticBolt],
    },
  });
  p.activate(seed);
  passEffectsStack(game);
  const own = p.zone("field")[0]!,
    foe = q.zone("field")[0]!,
    card = p.card(surgingAllegro);
  const offered = p
    .legalCommands()
    .map((x) => x.command)
    .find(
      (c) =>
        c.move === "activate-card" && c.cardId === card.objectId && c.paymentContributions?.length,
    );
  if (offered?.move !== "activate-card") throw new Error("Missing counter payment");
  const ruleId = offered.paymentContributions![0]!.ruleId;
  const payment = (...ids: (typeof own.objectId)[]) => [{ ruleId, costSelections: [ids] }];
  for (const ids of [
    [foe.objectId],
    [own.objectId, own.objectId],
    [p.card(lucanReactiveGenerator).objectId],
  ]) {
    const before = game.state;
    expect(() => p.activate(card, { paymentContributions: payment(...ids) })).toThrow();
    expect(game.state).toEqual(before);
  }
  expect(() =>
    p.activate(prismaticBolt, {
      targets: { "target-1": [foe.objectId] },
      paymentContributions: payment(own.objectId),
    }),
  ).toThrow();
  p.execute(offered);
  passEffectsStack(game);
  expect(object(own).counters.static).toBe(1);
  expect(object(foe).counters.static).toBe(2);
  expect(p.zone("memory")).toHaveLength(0);
  expect(game.state.players[p.id]!.states.empower).toBe(3);
});

it("Arclight Onslaught discounts only complete pairs and permits four returns including declined choices", () => {
  const hero = { kind: "champion", player: "controller" } as const;
  const seed = entryConditionResponse("seed", {
    kind: "add-counter",
    counter: "static",
    subject: hero,
    amount: 5,
  });
  const remove = entryConditionResponse("remove-static", {
    kind: "remove-counter",
    counter: "static",
    subject: hero,
    amount: 1,
  });
  const { game, p, q, activateFor, object } = cardScenario(arclightOnslaught, {
    name: "Lorraine",
    reserve: 4,
    zones: { hand: [arclightOnslaught, seed, ...copies(5, remove)], memory: copies(4) },
  });
  p.activate(seed);
  passEffectsStack(game);
  const unit = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  activateFor(arclightOnslaught, 2, { attackAttackerId: unit.objectId });
  passEffectsStack(game);
  declareResolvedAttack(game, unit.objectId, foe.objectId, "Strike the opposing champion");
  // The Arcane champion also receives the game's optional static-counter trigger.
  for (let i = 0; i < 80 && game.state.combat; i++) {
    const wait = game.waitState(),
      d = game.state.decision;
    if (d?.kind === "order-triggered-abilities") answerDecision(game, d.kind, d.pendingTriggerIds);
    else if (d?.kind === "resolve-optional-effect") answerDecision(game, d.kind, false);
    else if (d?.kind === "choose-retaliators") answerDecision(game, d.kind, []);
    else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
    else throw new Error(wait.kind);
  }
  passEffectsStack(game);
  expect(game.state.delayedTriggers.some((d) => d.remainingUses === 4)).toBe(true);
  for (let i = 0; i < 5; i++) {
    p.activate(p.cards(remove, { zone: "hand" })[0]!);
    passEffectsStack(game);
    if (i < 4) {
      answerDecision(game, "resolve-effect-choice", i === 1 ? [] : [p.zone("memory")[0]!.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeFalsy();
    expect(object(unit).counters.static ?? 0).toBe(4 - i);
  }
  expect(p.zone("memory")).toHaveLength(3);
});

for (const n of [0, 1, 2, 3]) {
  it(`Leviathan Irruption applies every reached threshold once at ${n} cards`, () => {
    const { game, p, q, object, activateFor } = cardScenario(leviathanIrruption, {
      reserve: 3,
      zones: {
        field: [trainingSword],
        hand: [leviathanIrruption],
        graveyard: [blitzMage, ...copies(4, nippingKicker)],
        "main-deck": copies(6),
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    activateFor(leviathanIrruption, 2, { attackAttackerId: hero.objectId });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "Irruption into champion");
    for (let i = 0; i < 80; i++) {
      const wait = game.waitState();
      if (game.state.decision?.kind === "resolve-effect-choice") break;
      if (game.state.decision?.kind === "choose-retaliators")
        answerDecision(game, "choose-retaliators", []);
      else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
      else throw new Error(wait.kind);
    }
    const ids = p.cards(nippingKicker).map((c) => c.objectId);
    expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [p.card(blitzMage).objectId]),
    ).toThrow();
    answerDecision(game, "resolve-effect-choice", ids.slice(0, n));
    game.resolveCombatWithoutRetaliation();
    passEffectsStack(game);
    expect(p.zone("banishment")).toHaveLength(n);
    expect(object(hero).states.has("rested")).toBe(n === 0);
    expect(p.zone("hand")).toHaveLength(n >= 2 ? 3 : 1);
    expect(object(foe).damage).toBe(3);
    if (n) {
      p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(n === 3 ? 10 : 4);
    }
  });
}

for (const accept of [true, false]) {
  it(`Stratum's recollection requires at least nine durability after Powercell sacrifices, accept=${accept}`, () => {
    const { game, p, object } = cardScenario(stratumAffluentHeights, {
      zones: {
        field: [stratumAffluentHeights, ...copies(2, powercell)],
        "main-deck": copies(8),
      },
      opponent: { "main-deck": copies(8) },
    });
    const domain = p.card(stratumAffluentHeights);
    for (let i = 0; i < 2; i++) {
      advanceToPhase(game, p.id, "end");
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      if (accept && game.state.decision) {
        answerDecision(game, "resolve-effect-choice", [
          p.cards(powercell, { zone: "field" })[0]!.objectId,
        ]);
        passEffectsStack(game);
      }
      expect(object(domain).counters.durability).toBe(accept ? 3 * (i + 2) : 3);
      advanceToMain(game, p.id, game.state.turn.number);
      expect(p.zone("hand")).toHaveLength(i + 1 + (accept && i === 1 ? 1 : 0));
    }
  });
}
