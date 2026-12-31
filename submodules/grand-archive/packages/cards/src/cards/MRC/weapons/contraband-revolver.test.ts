import { gunScenario } from "../../../testing/load-bullet.ts";
import { steelSlug } from "../items/steel-slug.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { contrabandRevolver } from "./contraband-revolver.ts";
import { proveGunMustBeLoaded } from "../../../testing/gun-loaded.ts";

/** @covers 8iopvc8sug-a1 */
describe("Contraband Revolver — Gun", () => {
  proveGunMustBeLoaded(contrabandRevolver);
});

/** @covers 8iopvc8sug-a2 */
for (const matching of [true, false])
  for (const ally of [true, false])
    it(`checks the hit object and class when firing a loaded Gun, class=${matching}, ally=${ally}`, () => {
      const { q, game, foe, attack } = gunScenario(contrabandRevolver, steelSlug, "ao8bki6fxx-a2", {
        gun: contrabandRevolver,
        matching,
        opponent: { field: [giantTortoise] },
      });
      const target = ally ? q.card(giantTortoise) : foe;
      attack(target);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(target.objectId)).toBe(matching && !ally ? 6 : 4);
      if (ally) expect(game.markedDamage(foe.objectId)).toBe(0);
    });
