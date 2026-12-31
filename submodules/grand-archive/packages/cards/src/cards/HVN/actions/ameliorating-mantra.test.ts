import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { amelioratingMantra } from "./ameliorating-mantra.ts";
import { it, expect } from "vitest";

/** @covers b3sm5e7pan-a1 */
for (const amount of [0, 1, 2, 3, 4])
  for (const n of [0, 1, 2])
    it(`removes a fixed pair independently from at most two targets, counters=${amount}, targets=${n}`, () => {
      const setup = entryConditionResponse("wither-pairs", {
        kind: "add-counter",
        counter: "wither",
        amount,
        subject: {
          kind: "each",
          collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY", "WEAPON"] } },
        },
      });
      const { game, p, q, pay, object, activateFor } = cardScenario(amelioratingMantra, {
        reserve: 3,
        zones: { hand: [amelioratingMantra, setup], field: [trainingSword, giantTortoise] },
        opponent: { field: [giantTortoise] },
      });
      const targets = [q.card(giantTortoise), p.card(trainingSword), p.card(giantTortoise)];
      if (amount) {
        p.activate(setup);
        passEffectsStack(game);
      }
      for (const invalid of [targets, targets.slice(0, 1).concat(targets[0]!)])
        expect(() =>
          p.activate(amelioratingMantra, {
            targets: { "target-1": invalid.map((r) => r.objectId) },
            reservePayment: pay(2),
          }),
        ).toThrow();
      activateFor(amelioratingMantra, 2, {
        targets: { "target-1": targets.slice(0, n).map((r) => r.objectId) },
      });
      passEffectsStack(game);
      for (const [i, target] of targets.entries())
        expect(object(target).counters.wither ?? 0).toBe(
          i < n && amount >= 2 ? amount - 2 : amount,
        );
    });
