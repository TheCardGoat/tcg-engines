import { advanceToMain } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { executionersSpear } from "./executioners-spear.ts";
import { it, expect } from "vitest";

/** @covers zv6yp6q7zw-a1 */
/** @covers zv6yp6q7zw-a2 */
for (const name of ["Jin", "Other"])
  for (const kill of [false, true])
    it(`lets the champion attack and restores spent durability on a Jin kill, lineage=${name}, lethal=${kill}`, () => {
      const { p, q, game, object } = cardScenario(executionersSpear, {
        phase: "materialize",
        name,
        zones: { "material-deck": [executionersSpear], "main-deck": copies(3) },
        opponent: { field: [giantTortoise, blitzMage] },
      });
      const spear = p.card(executionersSpear),
        hero = p.zone("field")[0]!,
        target = q.card(kill ? blitzMage : giantTortoise);
      p.materialize(spear);
      advanceToMain(game, p.id);
      expect(object(spear).counters.durability).toBe(2);
      expect(() => p.declareAttack(hero, target)).toThrow();
      p.declareAttack(hero, target, { weaponIds: [spear.objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(target).zone).toBe(kill ? "graveyard" : "field");
      if (!kill) expect(game.markedDamage(target.objectId)).toBe(1);
      expect(object(spear).counters.durability).toBe(kill && name === "Jin" ? 2 : 1);
    });
