import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { triskitGuidanceAngel } from "../../DOA/allies/triskit-guidance-angel.ts";
import { strikeOfSingularity } from "./strike-of-singularity.ts";
import { it, expect } from "vitest";

/** @covers AMv1u54B2s-a1 */
for (const matching of [true, false])
  for (const branch of ["empty", "one", "last response", "ally"])
    it(`doubles only if the defender has an empty hand at damage, class=${matching}, ${branch}`, () => {
      const response = entryConditionResponse("last-card", { kind: "no-op" });
      const { game, p, q, attack, foe } = attackScenario(strikeOfSingularity, 4, {
        matching,
        reserve: 1,
        opponent: {
          field: [triskitGuidanceAngel],
          hand: branch === "empty" || branch === "ally" ? [] : [response],
          memory: copies(3),
        },
      });
      const target = branch === "ally" ? q.card(triskitGuidanceAngel) : foe;
      attack(target);
      if (branch === "last response") {
        p.pass();
        q.activate(response);
        passEffectsStack(game);
      }
      expect(p.zone("hand")).toHaveLength(1);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(target.objectId)).toBe(matching && branch !== "one" ? 8 : 4);
    });
