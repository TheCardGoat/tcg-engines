import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { incendiaryShot } from "./incendiary-shot.ts";
import { proveLoadBullet, gunScenario } from "../../../testing/load-bullet.ts";

/** @covers 3qu7d6sopo-a1 */
describe("incendiaryShot — load into an unloaded Gun", () => {
  proveLoadBullet({ card: incendiaryShot, abilityId: "3qu7d6sopo-a1", reserveCost: 0 });
});

/** @covers 3qu7d6sopo-a2 */
for (const matching of [true, false])
  for (const ally of [true, false])
    it(`checks the hit object and class when firing a loaded Gun, class=${matching}, ally=${ally}`, () => {
      const { q, game, foe, attack } = gunScenario(
        incendiaryShot,
        incendiaryShot,
        "3qu7d6sopo-a1",
        { matching, opponent: { field: [giantTortoise] } },
      );
      const target = ally ? q.card(giantTortoise) : foe;
      attack(target);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(target.objectId)).toBe(matching ? 5 : 3);
      if (ally) expect(game.markedDamage(foe.objectId)).toBe(0);
    });
