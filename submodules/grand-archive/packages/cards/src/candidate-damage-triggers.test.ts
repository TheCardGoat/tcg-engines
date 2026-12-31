import { expect, it } from "vitest";
import {
  advanceToPhase,
  advanceToMain,
  answerDecision,
  passEffectsStack,
} from "./testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "./testing/card-scenario.ts";
import { entryConditionResponse } from "./testing/entry-condition-response.ts";
import { damageScenario } from "./testing/damage-scenario.ts";
import { lineageTestChampion } from "./testing/champion-lineage.ts";
import { enableAllTestElements } from "./testing/class-bonus-test-champion.ts";
import {
  condenseAura,
  nippingKicker,
  automatonDrone,
  capacitorCore,
  cindersOfConflict,
  cpuBot,
  salvationsDominion,
  scaldingAethercharge,
  unbiddenTransfusion,
  woodlandSquirrels,
} from "./testing/review-set.ts";

const hero = { kind: "champion", player: "controller" } as const;
for (const removed of [0, 1, 3]) {
  it(`Cinders of Conflict deals separate packets for actual removals after spending ${removed} counters`, () => {
    const spend = entryConditionResponse("spend", {
      kind: "remove-counter",
      subject: hero,
      counter: "preparation",
      amount: removed,
    });
    const { game, p, object, q, activateFor } = cardScenario(cindersOfConflict, {
      reserve: 4,
      matching: removed !== 1,
      zones: {
        hand: [cindersOfConflict, spend],
        "main-deck": copies(2),
      },
      opponent: { "main-deck": copies(3) },
    });
    const unit = p.zone("field")[0]!;
    activateFor(cindersOfConflict, removed === 1 ? 3 : 2);
    passEffectsStack(game);
    expect(object(unit).counters.preparation).toBe(3);
    if (removed) {
      p.activate(spend);
      passEffectsStack(game);
    }
    advanceToMain(game, q.id);
    expect(object(unit).counters.preparation ?? 0).toBe(0);
    expect(object(unit).damage).toBe(2 * (3 - removed));
    expect(game.state.eventHistory.filter((e) => e.type === "damage-marked")).toHaveLength(
      3 - removed,
    );
    advanceToMain(game, p.id);
    expect(object(unit).damage).toBe(2 * (3 - removed));
  });
}
// Recover 2.1: recovery amount is the instruction, even when fewer damage
// counters are removed. A nonzero recovery at full life still triggers.
for (const amount of [1, 5, 8, 11]) {
  it(`Unbidden Transfusion targets after recovering ${amount} and consumes the trigger once`, () => {
    const recover = entryConditionResponse("recover", {
      kind: "recover",
      player: "controller",
      amount,
    });
    const { game, p, q, object, activateFor } = damageScenario(unbiddenTransfusion, amount - 1, {
      reserve: 5,
      zones: { hand: [recover, unbiddenTransfusion, recover] },
    });
    const foe = q.zone("field")[0]!;
    activateFor(unbiddenTransfusion, 4);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    p.activate(p.cards(recover, { zone: "hand" })[0]!);
    passEffectsStack(game);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [foe.objectId] } });
    passEffectsStack(game);
    expect(object(foe).damage).toBe(Math.min(8, amount));
    expect(object(p.zone("field")[0]!).damage).toBe(0);
    expect(game.state.delayedTriggers).toHaveLength(0);
    p.activate(p.card(recover, { zone: "hand" }));
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(object(foe).damage).toBe(Math.min(8, amount));
  });
}
for (const level of [true, false]) {
  for (const self of [true, false]) {
    it(`Scalding Aethercharge adds one separate hit per level-up, level=${level} self=${self}`, () => {
      const one = enableAllTestElements(lineageTestChampion("Rising", 1));
      const { game, p, q, object, activateFor } = cardScenario(scaldingAethercharge, {
        champion: enableAllTestElements(lineageTestChampion("Rising", 0)),
        reserve: 3,
        phase: "materialize",
        zones: {
          hand: [scaldingAethercharge],
          memory: copies(1),
          "material-deck": [one],
          "main-deck": copies(2),
        },
      });
      const target = (self ? p : q).zone("field")[0]!;
      if (level) {
        p.materialize(one);
        passEffectsStack(game);
      }
      advanceToMain(game, p.id);
      activateFor(scaldingAethercharge, 2, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      if (game.state.decision) answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
      const n = level && self ? 2 : 1;
      expect(object(target).damage).toBe(2 * n);
      expect(game.state.eventHistory.filter((e) => e.type === "damage-marked")).toHaveLength(n);
    });
  }
}
it("Capacitor Core adds a buff to each Automaton in one simultaneous group only", () => {
  const summon = entryConditionResponse("pair", {
    kind: "summon",
    controller: "controller",
    object: "Automaton Drone",
    amount: 2,
  });
  const one = enableAllTestElements(lineageTestChampion("Power", 1));
  const { game, p, object, activateFor } = cardScenario(capacitorCore, {
    champion: enableAllTestElements(lineageTestChampion("Power", 0)),
    definitions: [automatonDrone],
    phase: "materialize",
    reserve: 3,
    zones: {
      field: [capacitorCore],
      "material-deck": [one],
      hand: [summon, cpuBot],
      "main-deck": copies(3),
    },
  });
  const core = p.card(capacitorCore);
  p.materialize(one, { activeMemoryObjectIds: [core.objectId] });
  passEffectsStack(game);
  expect(object(core).zone).toBe("graveyard");
  advanceToMain(game, p.id);
  p.activate(summon);
  passEffectsStack(game);
  expect(p.cards(automatonDrone).map((c) => object(c).counters.buff ?? 0)).toEqual([1, 1]);
  activateFor(cpuBot, 2);
  passEffectsStack(game);
  expect(object(p.card(cpuBot)).counters.buff ?? 0).toBe(0);
});

it("Salvation's Dominion prevents damage on both sides and empowers only its controller", () => {
  const first = entryConditionResponse("first", {
    kind: "deal-damage",
    source: { kind: "source" },
    recipient: hero,
    amount: 2,
  });
  const second = entryConditionResponse("second", {
    kind: "deal-damage",
    source: { kind: "source" },
    recipient: { kind: "champion", player: "opponent" },
    amount: 4,
  });
  const self = entryConditionResponse("self", {
    kind: "deal-damage",
    source: { kind: "source" },
    recipient: {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "type", oneOf: ["DOMAIN"] } },
    },
    amount: 1,
  });
  const { game, p, object } = cardScenario(salvationsDominion, {
    zones: { field: [salvationsDominion], hand: [first, second, self], "main-deck": copies(3) },
    opponent: { "main-deck": copies(3) },
  });
  p.activate(first);
  passEffectsStack(game);
  expect(object(p.zone("field")[0]!).damage).toBe(0);
  expect(game.state.players[p.id]!.states.empower).toBe(2);
  const resumed = resumeScenario(game);
  for (const card of [second, self]) {
    resumed.p.activate(card);
    passEffectsStack(resumed.game);
  }
  expect(resumed.object(resumed.q.zone("field")[0]!).damage).toBe(0);
  expect(resumed.game.state.players[p.id]!.states.empower).toBe(6);
  expect(resumed.game.state.players[resumed.q.id]!.states.empower ?? 0).toBe(0);
  expect(resumed.object(resumed.p.card(salvationsDominion)).counters.durability).toBe(7);
  advanceToMain(resumed.game, resumed.q.id);
  advanceToMain(resumed.game, p.id);
  expect(resumed.p.cards(salvationsDominion, { zone: "graveyard" })).toHaveLength(1);
});

for (const available of [true, false]) {
  for (const decline of available ? [false, true] : [false]) {
    it(`Condense Aura checks Floating Memory during materialization only, available=${available}, decline=${decline}`, () => {
      const base = enableAllTestElements(lineageTestChampion("Power", 0));
      const one = enableAllTestElements(lineageTestChampion("Power", 1));
      const two = enableAllTestElements(lineageTestChampion("Power", 2));
      const rest = entryConditionResponse("rest", { kind: "rest", subject: hero });
      const { game, p, object, q, activateFor } = cardScenario(condenseAura, {
        champion: base,
        reserve: 3,
        zones: {
          field: [capacitorCore],
          hand: [rest, condenseAura],
          graveyard: available ? [nippingKicker] : [],
          memory: copies(2),
          "material-deck": [one, two],
          "main-deck": copies(5),
        },
        opponent: { "main-deck": copies(3) },
      });
      const unit = p.card(base),
        core = p.card(capacitorCore),
        target = p.card(one);
      p.activate(rest);
      passEffectsStack(game);
      activateFor(condenseAura, 2);
      passEffectsStack(game);
      expect(object(unit).states.has("rested")).toBe(true);
      if (available) {
        answerDecision(game, "resolve-effect-choice", decline ? [] : [target.objectId]);
        passEffectsStack(game);
        if (!decline) {
          expect(game.state.decision?.kind).toBe("announce-effect-materialization");
          for (const bad of [{}, { activeMemoryObjectIds: [core.objectId] }]) {
            const before = game.state;
            expect(() => answerDecision(game, "announce-effect-materialization", bad)).toThrow();
            expect(game.state).toEqual(before);
          }
          const floating = p.card(nippingKicker);
          expect(
            p
              .legalCommands()
              .some(
                ({ command: c }) =>
                  c.move === "answer-decision" &&
                  JSON.stringify(c.answer).includes(floating.objectId),
              ),
          ).toBe(true);
          answerDecision(game, "announce-effect-materialization", {
            floatingMemoryCardIds: [floating.objectId],
          });
          passEffectsStack(game);
          expect(object(floating).zone).toBe("banishment");
        }
      }
      expect(game.state.decision).toBeNull();
      expect(object(unit).states.has("rested")).toBe(!available || decline);
      expect(object(core).zone).toBe("field");
      expect(p.zone("memory")).toHaveLength(4);
      advanceToMain(game, q.id);
      advanceToPhase(game, p.id, "materialize");
      p.materialize(available && !decline ? two : one);
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(available && !decline ? 2 : 3);
    });
  }
}
