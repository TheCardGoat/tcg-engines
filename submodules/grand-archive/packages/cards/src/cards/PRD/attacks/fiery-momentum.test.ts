import { attackScenario } from "../../../testing/attack-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fieryMomentum } from "./fiery-momentum.ts";
import { it, expect } from "vitest";

/** @covers LUfgfsWTTO-a1 */
for (const matching of [true, false])
  for (const count of [0, 1, 3])
    it(`adds one for each friendly Fire card in the graveyard, class=${matching}, count=${count}`, () => {
      const { game, attack, foe, object } = attackScenario(fieryMomentum, 3, {
        matching,
        zones: { graveyard: [giantTortoise, ...copies(count, blitzMage)], banishment: [blitzMage] },
        opponent: { graveyard: copies(4, blitzMage) },
      });
      attack();
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(matching ? 2 + count : 2);
    });
