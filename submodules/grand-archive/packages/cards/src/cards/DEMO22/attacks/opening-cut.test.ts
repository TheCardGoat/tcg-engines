import { describe, expect, it } from "vitest";
import { proveAttackPower } from "../../../testing/attack-power.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { openingCut } from "./opening-cut.ts";

/** @covers vBetRTn3eW-a1 */
for (const matching of [true, false])
  for (const initial of [0, 1, 2])
    it(`counts the reserve payment toward exactly one memory, class=${matching}, initial=${initial}`, () => {
      const { game, p, attack, foe, object } = attackScenario(openingCut, 1, {
        matching,
        zones: { memory: copies(initial) },
        opponent: { memory: copies(1) },
      });
      attack();
      expect(p.zone("memory")).toHaveLength(initial + 1);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(matching && initial === 0 ? 3 : 1);
    });

for (const before of [0, 1, 2])
  describe(`Opening Cut with ${before} in memory before payment`, () => {
    for (const classBonus of [false, true])
      proveAttackPower({
        card: openingCut,
        cost: 1,
        classBonus,
        power: classBonus && before === 0 ? 3 : 1,
        zones: { memory: Array.from({ length: before }, () => woodlandSquirrels) },
        opposingZones: { memory: [woodlandSquirrels] },
      });
  });
