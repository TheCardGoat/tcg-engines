import { describe, expect, it } from "vitest";
import { proveAttackPower } from "../../../testing/attack-power.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { defendersMaul } from "../../AMB/weapons/defenders-maul.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { openingCut } from "../../DEMO22/attacks/opening-cut.ts";
import { steelHalberd } from "../../P24/weapons/steel-halberd.ts";
import { invigoratedSlash } from "../../P26/attacks/invigorated-slash.ts";
import { reapingLegacy } from "./reaping-legacy.ts";

/** @covers XDVIiIfKZk-a1 */
for (const matching of [true, false])
  for (const count of [0, 1, 3])
    it(`counts only Sword regalia weapons in the attacker's banishment, class=${matching}, count=${count}`, () => {
      const { game, attack, foe, object } = attackScenario(reapingLegacy, 4, {
        matching,
        zones: {
          banishment: [steelHalberd, invigoratedSlash, ...copies(count, trainingSword)],
          graveyard: [trainingSword],
        },
        opponent: { banishment: copies(4, trainingSword) },
      });
      attack();
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(matching ? 3 + count : 3);
    });

for (const count of [0, 1, 3])
  describe(`Reaping Legacy with ${count} owned Sword regalia weapons banished`, () => {
    for (const classBonus of [false, true])
      proveAttackPower({
        card: reapingLegacy,
        cost: 4,
        classBonus,
        power: 3 + (classBonus ? count : 0),
        zones: {
          banishment: [
            openingCut,
            defendersMaul,
            ...Array.from({ length: count }, () => trainingSword),
          ],
          "material-deck": [trainingSword],
        },
        opposingZones: { banishment: [trainingSword] },
      });
  });
