import { it, expect } from "vitest";
import { passEffectsStack, answerDecision } from "./testing/decisions.ts";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { damageScenario } from "./testing/damage-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import {
  aeneanWhirledWard,
  waveformBarrier,
  parallelizationBarrier,
  systemRecovery,
  phlebotomize,
  protocolVigor,
  cpuBot,
  elysianRoleModel,
  poisonousApple,
  silentTrade,
  trainingSword,
} from "./testing/review-set.ts";

const hero = { kind: "champion", player: "controller" } as const;
const hit = entryConditionResponse("barrier-hit", {
  kind: "deal-damage",
  recipient: hero,
  source: { kind: "source" },
  amount: 9,
});
for (const [level, elysian, matching] of [
  [0, true, true],
  [2, false, true],
  [3, true, false],
  [3, true, true],
] as const) {
  it(`Aenean Whirled Ward separates the Elysian class discount from level prevention, LV${level} Elysian=${elysian} match=${matching}`, () => {
    const { p, game, object, activateFor } = cardScenario(aeneanWhirledWard, {
      level,
      matching,
      life: 30,
      reserve: 3,
      zones: {
        hand: [aeneanWhirledWard, hit],
        field: elysian ? copies(matching ? 2 : 1, elysianRoleModel) : [],
      },
    });
    const champion = p.zone("field")[0]!;
    activateFor(aeneanWhirledWard, elysian && matching ? 1 : 2, {
      targets: { "target-1": [champion.objectId] },
    });
    passEffectsStack(game);
    p.activate(hit);
    passEffectsStack(game);
    // Elysian Aura also grants this Aenean Spell +2 LV, even without the class bonus.
    expect(object(champion).damage).toBe(7 - level - (elysian ? 2 : 0));
  });
}
for (const amount of [0, 2, 4, 5]) {
  it(`Waveform Barrier limits the aria bonus to four, counters=${amount}`, () => {
    const add = entryConditionResponse("aria", {
      kind: "add-counter",
      subject: hero,
      counter: "aria",
      amount,
    });
    const { p, game, object, activateFor } = cardScenario(waveformBarrier, {
      life: 30,
      reserve: 3,
      zones: { hand: [waveformBarrier, hit, add] },
    });
    if (amount) {
      p.activate(add);
      passEffectsStack(game);
    }
    const champion = p.zone("field")[0]!;
    expect(object(champion).counters.aria ?? 0).toBe(amount);
    activateFor(waveformBarrier, 2);
    passEffectsStack(game);
    p.activate(hit);
    passEffectsStack(game);
    expect(object(champion).damage).toBe(7 - Math.min(amount, 4));
  });
}
for (const attached of [false, true]) {
  it(`System Recovery and Parallelization Barrier count only Program objects in play, attached=${attached}`, () => {
    const { p, game, object, activateFor } = damageScenario(systemRecovery, 8, {
      reserve: 6,
      zones: {
        hand: [systemRecovery, parallelizationBarrier, hit, protocolVigor],
        field: [cpuBot],
        graveyard: [protocolVigor],
      },
    });
    const champion = p.zone("field")[0]!;
    if (attached) {
      activateFor(protocolVigor, 0, {
        targets: { "intrinsic-link-target": [p.card(cpuBot).objectId] },
      });
      passEffectsStack(game);
    }
    const amount = 2 + Number(attached);
    activateFor(systemRecovery, 2);
    passEffectsStack(game);
    expect(object(champion).damage).toBe(8 - amount);
    activateFor(parallelizationBarrier, 2, { targets: { "target-1": [champion.objectId] } });
    passEffectsStack(game);
    p.activate(hit);
    passEffectsStack(game);
    expect(object(champion).damage).toBe(17 - amount * 2);
  });
}

for (const heal of [true, false]) {
  it(`Phlebotomize discounts by champion level and applies just the chosen mode, heal=${heal}`, () => {
    const { p, q, activateFor, object, game } = damageScenario(phlebotomize, 9, {
      level: 3,
      reserve: 9,
      zones: { hand: [phlebotomize] },
    });
    const own = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    activateFor(
      phlebotomize,
      7,
      heal
        ? { modeIds: ["mode-1"] }
        : { modeIds: ["mode-2"], targets: { "target-1": [foe.objectId] } },
    );
    passEffectsStack(game);
    expect(object(own).damage).toBe(heal ? 3 : 9);
    expect(object(foe).damage).toBe(heal ? 0 : 6);
  });
}

for (const materialize of [true, false]) {
  it(`Silent Trade recovers two only if it does not materialize Poisonous Apple, materialize=${materialize}`, () => {
    const { p, game, object, activateFor } = damageScenario(silentTrade, 5, {
      reserve: 3,
      zones: { hand: [silentTrade], "material-deck": [trainingSword, poisonousApple] },
    });
    const apple = p.card(poisonousApple);
    activateFor(silentTrade, 2);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", materialize);
    passEffectsStack(game);
    if (materialize) {
      if (game.state.decision?.kind === "resolve-effect-choice") {
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [p.card(trainingSword).objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [apple.objectId]);
        passEffectsStack(game);
      }
      answerDecision(game, "announce-effect-materialization", {});
      passEffectsStack(game);
    }
    expect(object(apple).zone).toBe(materialize ? "field" : "material-deck");
    expect(object(p.zone("field")[0]!).damage).toBe(materialize ? 5 : 3);
  });
}

for (const [name, influence] of [
  ["Dante", 7],
  ["Dante", 8],
  ["Lorraine", 7],
] as const) {
  it(`Elysian Role Model checks each player's influence separately for ${name} against ${influence} cards`, () => {
    const { p, q, game, activateFor } = cardScenario(elysianRoleModel, {
      name,
      reserve: 7,
      zones: { hand: [elysianRoleModel], "main-deck": copies(5) },
      opponent: { hand: copies(influence), "main-deck": copies(5) },
    });
    activateFor(elysianRoleModel, 3);
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(3 + Number(name === "Dante"));
    expect(q.zone("memory")).toHaveLength(Number(name === "Dante" && influence <= 7));
    expect(game.state.players[p.id]!.states["crowds-favor"] === true).toBe(name === "Dante");
  });
}
