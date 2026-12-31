import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { curvedDagger } from "../../DOA/weapons/curved-dagger.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { triboelectricFortification } from "./triboelectric-fortification.ts";
import { it, expect } from "vitest";

/** @covers uL4wFn96Hg-a1 */
for (const n of [0, 1, 2, 3])
  for (const weapon of [true, false])
    it(`uses the actual static counters removed for both damage and durability, n=${n}, weapon=${weapon}`, () => {
      const setup = entryConditionResponse("static-sources", {
        kind: "add-counter",
        counter: "static",
        amount: 2,
        subject: {
          kind: "each",
          collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY", "CHAMPION"] } },
        },
      });
      const { game, p, q, object, activateFor, pay } = cardScenario(triboelectricFortification, {
        reserve: 2,
        zones: {
          hand: [triboelectricFortification, setup],
          field: [giantTortoise, curvedDagger, ...(weapon ? [trainingSword] : [])],
        },
        opponent: { field: [trainingSword] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        ally = p.card(giantTortoise),
        dagger = p.card(curvedDagger);
      p.activate(setup);
      passEffectsStack(game);
      expect(() =>
        p.activate(triboelectricFortification, {
          reservePayment: pay(1),
          targets: { "target-unit": [dagger.objectId] },
        }),
      ).toThrow();
      activateFor(triboelectricFortification, 1, { targets: { "target-unit": [foe.objectId] } });
      passEffectsStack(game);
      const allocation = (a: number, b: number, who = hero) =>
        answerDecision(game, "resolve-counter-allocation", {
          allocations: [
            { objectId: who.objectId, amount: a },
            { objectId: ally.objectId, amount: b },
          ].filter((r) => r.amount > 0),
        });
      expect(() => allocation(3, 0)).toThrow();
      expect(() => allocation(1, 0, foe)).toThrow();
      expect(() => allocation(2, 2)).toThrow();
      allocation(Math.min(n, 2), Math.max(0, n - 2));
      if (weapon && currentDecision(game)) {
        for (const bad of [q.card(trainingSword), dagger])
          expect(() => answerDecision(game, "resolve-effect-choice", [bad.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [p.card(trainingSword).objectId]);
      }
      passEffectsStack(game);
      expect(currentDecision(game)).toBeFalsy();
      expect(object(foe).damage).toBe(n);
      expect(object(foe).counters.static).toBe(2);
      expect((object(hero).counters.static ?? 0) + (object(ally).counters.static ?? 0)).toBe(4 - n);
      expect(object(dagger).counters.durability).toBe(1);
      if (weapon) expect(object(p.card(trainingSword)).counters.durability).toBe(2 + n);
    });
