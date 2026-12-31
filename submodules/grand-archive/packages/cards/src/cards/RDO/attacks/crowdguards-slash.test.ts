import { describe, expect, it } from "vitest";
import { proveAttackPower } from "../../../testing/attack-power.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { crowdguardsSlash } from "./crowdguards-slash.ts";

/** @covers 23ag70F2uz-a1 */
for (const matching of [true, false])
  for (const count of [1, 2, 3])
    it(`counts the enemy champion and allies, excluding weapons and friendly units, class=${matching}, allies=${count}`, () => {
      const { game, attack, foe, object } = attackScenario(crowdguardsSlash, 3, {
        matching,
        zones: { field: copies(3, giantTortoise) },
        opponent: { field: [...copies(count, giantTortoise), trainingSword] },
      });
      attack();
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(matching && count >= 2 ? 6 : 4);
    });

for (const allies of [0, 1, 2, 3])
  describe(`Crowdguard's Slash against a champion with ${allies} allies`, () => {
    for (const classBonus of [false, true])
      proveAttackPower({
        card: crowdguardsSlash,
        cost: 3,
        classBonus,
        power: classBonus && allies >= 2 ? 6 : 4,
        zones: { field: [woodlandSquirrels, woodlandSquirrels] },
        opposingZones: {
          field: [trainingSword, ...Array.from({ length: allies }, () => woodlandSquirrels)],
        },
      });
  });
