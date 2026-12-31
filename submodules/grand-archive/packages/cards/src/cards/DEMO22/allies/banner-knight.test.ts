import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { bannerKnight } from "./banner-knight.ts";
import { it, expect } from "vitest";

/** @covers IAkuSSnzYB-a1 */
for (const level of [1, 2, 3])
  for (const matching of [true, false])
    it(`strengthens other friendly allies and weapons at level two, class=${matching}, level=${level}`, () => {
      const { p, q, stat, game } = cardScenario(bannerKnight, {
        matching,
        level,
        zones: { field: [bannerKnight, trainingSword, giantTortoise] },
        opponent: { field: [trainingSword, giantTortoise] },
      });
      const bonus = Number(level >= 2 && matching);
      expect(
        [
          p.card(bannerKnight),
          p.card(trainingSword),
          p.card(giantTortoise),
          q.card(trainingSword),
          q.card(giantTortoise),
        ].map((c) => stat(c, "power")),
      ).toEqual([1, 1 + bonus, 1 + bonus, 1, 1]);
      const foe = q.zone("field")[0]!;
      p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(foe.objectId)).toBe(1 + bonus);
    });
