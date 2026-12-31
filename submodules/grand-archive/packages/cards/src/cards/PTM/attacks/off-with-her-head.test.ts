import { describe, expect, it } from "vitest";
import { proveAttackPower } from "../../../testing/attack-power.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { triskitGuidanceAngel } from "../../DOA/allies/triskit-guidance-angel.ts";
import { offWithHerHead } from "./off-with-her-head.ts";

/** @covers deO56qXfbP-a1 */
for (const kind of ["unique", "ordinary", "champion"])
  it(`checks the type and uniqueness of the attack target, ${kind}`, () => {
    const { game, q, attack, foe } = attackScenario(offWithHerHead, 2, {
      opponent: { field: [triskitGuidanceAngel, giantTortoise] },
    });
    const target =
      kind === "unique"
        ? q.card(triskitGuidanceAngel)
        : kind === "ordinary"
          ? q.card(giantTortoise)
          : foe;
    attack(target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(kind === "unique" ? 5 : 2);
  });

for (const defendingAlly of [triskitGuidanceAngel, giantTortoise])
  for (const allyTarget of [true, false]) {
    describe(`Off With Her Head attacks the ${allyTarget ? "ally" : "champion"} with ${defendingAlly.slug} in play`, () => {
      proveAttackPower({
        card: offWithHerHead,
        cost: 2,
        defendingAlly,
        allyTarget,
        power: allyTarget && defendingAlly === triskitGuidanceAngel ? 5 : 2,
      });
    });
  }
