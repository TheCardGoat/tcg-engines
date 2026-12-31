import { attackScenario } from "../../../testing/attack-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { iceboundSlam } from "./icebound-slam.ts";

/** @covers 6fxxgmuesd-a1 */
describe("Icebound Slam — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: iceboundSlam, discount: 2 });
});

/** @covers 6fxxgmuesd-a2 */
for (const matching of [true, false])
  for (const waters of [3, 4, 5])
    it(`checks the Water count after milling, class=${matching}, milled Water=${waters}`, () => {
      const { game, p, attack, foe, object, stat, source } = attackScenario(
        iceboundSlam,
        matching ? 5 : 7,
        {
          matching,
          zones: {
            graveyard: [giantTortoise],
            "main-deck": [...copies(waters, giantTortoise), ...copies(6 - waters, blitzMage)],
          },
          opponent: { graveyard: copies(6, giantTortoise) },
        },
      );
      attack();
      expect(stat(source, "power")).toBe(3);
      passEffectsStack(game);
      expect(p.zone("graveyard")).toHaveLength(6);
      expect(p.zone("main-deck")).toHaveLength(1);
      const total = waters + 1 >= 5 ? 8 : 3;
      expect(stat(source, "power")).toBe(total);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(total);
    });
