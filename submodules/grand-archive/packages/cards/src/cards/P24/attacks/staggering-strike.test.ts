import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { staggeringStrike } from "./staggering-strike.ts";
import { it, expect } from "vitest";

/** @covers opb1wdktia-a2 */
// Use the same fixed-count interpretation as Discharger.
for (const amount of [0, 1, 2, 3, 4])
  for (const hitChampion of [true, false])
    it(`removes a group of three preparation counters from the hit champion only, counters=${amount}, champion=${hitChampion}`, () => {
      const gain = entryConditionResponse("preparation", {
        kind: "add-counter",
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "each-player",
            filter: { kind: "type", oneOf: ["CHAMPION"] },
          },
        },
        counter: "preparation",
        amount,
      });
      const { game, p, q, pay, object } = cardScenario(staggeringStrike, {
        reserve: 3,
        zones: { hand: [gain, staggeringStrike] },
        opponent: { field: [giantTortoise] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        target = hitChampion ? foe : q.card(giantTortoise);
      p.activate(gain);
      passEffectsStack(game);
      expect(object(foe).counters.preparation ?? 0).toBe(amount);
      p.activate(staggeringStrike, { reservePayment: pay(3), attackAttackerId: hero.objectId });
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, target.objectId, "Staggering Strike");
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(target.objectId)).toBe(3);
      expect(object(hero).counters.preparation ?? 0).toBe(amount);
      expect(object(foe).counters.preparation ?? 0).toBe(
        hitChampion && amount >= 3 ? amount - 3 : amount,
      );
    });
