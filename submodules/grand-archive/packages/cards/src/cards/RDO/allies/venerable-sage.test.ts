import { advanceToMain as advanceCurrents } from "../../../testing/shifting-currents.ts";
import { directionTriggerFixture } from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { venerableSage } from "./venerable-sage.ts";
import { it, expect } from "vitest";

/** @covers FwPdj4PkSS-a1 */
for (const bonus of [true, false])
  it(`stacks one bonus per direction change only for Kongming, bonus=${bonus}`, () => {
    const { game, p, q, stat, changeDirection } = directionTriggerFixture(
      { field: [venerableSage] },
      bonus,
    );
    const ally = p.card(venerableSage),
      other = q.card(venerableSage);
    for (const [n, direction] of (["east", "west", "south"] as const).entries()) {
      changeDirection(direction);
      passEffectsStack(game);
      const increase = bonus ? n + 1 : 0;
      expect([stat(ally, "power"), stat(ally, "life")]).toEqual([1 + increase, 4 + increase]);
      expect([stat(other, "power"), stat(other, "life")]).toEqual([1, 4]);
    }
    advanceCurrents(game, q.id);
    expect([stat(ally, "power"), stat(ally, "life")]).toEqual([1, 4]);
  });
