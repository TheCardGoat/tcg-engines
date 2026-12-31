import { omenScenario } from "../../../testing/omen-scenario.ts";
import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { invertedPyroslash } from "./inverted-pyroslash.ts";
import { it, expect } from "vitest";

/** @covers X5XONoPY6Z-a1 */
/** @covers X5XONoPY6Z-a2 */
for (const n of [0, 1, 2, 3])
  for (const bonus of [true, false])
    it(`discounts at most two Fire omens with Ciel and damages the attacker on attack, Ciel=${bonus}, Fire=${n}`, () => {
      const { game, object, activateFor, hero, foe } = omenScenario(
        invertedPyroslash,
        [...copies(n, sparkAlight), giantTortoise],
        {
          name: bonus ? "Ciel" : "Other",
          reserve: 6,
          zones: { hand: [invertedPyroslash] },
          opponent: { banishment: [sparkAlight] },
        },
      );
      activateFor(invertedPyroslash, 5 - (bonus ? 2 * Math.min(n, 2) : 0), {
        attackAttackerId: hero.objectId,
      });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(0);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve Inverted Pyroslash");
      passEffectsStack(game);
      expect(object(hero).damage).toBe(5);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(6);
    });
