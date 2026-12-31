import { omenScenario } from "../../../testing/omen-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { grandeSonnerie } from "./grande-sonnerie.ts";
import { it, expect } from "vitest";

/** @covers s4b2mkh1xm-a1 */
for (const bonus of [false, true])
  for (const cost of [2, 3, 4])
    it(`adds two power at ten total reserve cost of own omens, Ciel=${bonus}, cost=${7 + cost}`, () => {
      const extra = cost === 2 ? sparkAlight : cost === 3 ? nascentBlast : giantTortoise;
      const { game, p, object, stat, hero, foe } = omenScenario(
        grandeSonnerie,
        [giantTortoise, nascentBlast, extra],
        {
          name: bonus ? "Ciel" : "Other",
          zones: { field: [grandeSonnerie] },
          opponent: { banishment: [giantTortoise] },
        },
      );
      const blade = p.card(grandeSonnerie),
        expected = bonus && cost >= 3 ? 4 : 2;
      expect(stat(blade, "power")).toBe(expected);
      p.declareAttack(hero, foe, { weaponIds: [blade.objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(expected);
    });
