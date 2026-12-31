import { omenScenario } from "../../../testing/omen-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grandeAiguille } from "./grande-aiguille.ts";
import { it, expect } from "vitest";

/** @covers 6ihv6hbvye-a1 */
for (const n of [1, 2, 3])
  for (const bonus of [true, false])
    it(`counts only ally omens for the weapon bonus, Ciel=${bonus}, allies=${n}`, () => {
      const { game, p, object, stat, hero, foe } = omenScenario(
        grandeAiguille,
        [...copies(n, giantTortoise), sparkAlight],
        {
          name: bonus ? "Ciel" : "Other",
          zones: { field: [grandeAiguille] },
          opponent: { banishment: [giantTortoise] },
        },
      );
      const blade = p.card(grandeAiguille),
        expected = bonus && n >= 2 ? 2 : 1;
      expect(stat(blade, "power")).toBe(expected);
      p.declareAttack(hero, foe, { weaponIds: [blade.objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(expected);
    });
