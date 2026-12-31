import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { redSlime } from "../../FTC/allies/red-slime.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { slimesBlessing } from "./slimes-blessing.ts";

/** @covers ioxgugw9r9-a1 */
describe("Slime's Blessing — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: slimesBlessing, discount: 1 });
});

/** @covers ioxgugw9r9-a2 */
for (const n of [0, 1, 2, 3])
  for (const reverse of [true, false])
    it(`places level only on champions and buff only on Slime allies, count=${n}, reverse=${reverse}`, () => {
      const { game, p, q, object, stat, activateFor } = cardScenario(slimesBlessing, {
        reserve: 4,
        zones: { hand: [slimesBlessing], field: [blueSlime, trainingSword, giantTortoise] },
        opponent: { field: [redSlime] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        animal = p.card(giantTortoise),
        blue = p.card(blueSlime),
        red = q.card(redSlime);
      const units = [hero, red, animal, foe, blue],
        selected = (reverse ? [...units].reverse() : units).slice(0, n);
      activateFor(slimesBlessing, 2);
      passEffectsStack(game);
      for (const bad of [[p.card(trainingSword)], [hero, hero], units.slice(0, 4)])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            bad.map((r) => r.objectId),
          ),
        ).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        selected.map((r) => r.objectId),
      );
      passEffectsStack(game);
      for (const unit of units) {
        const level = (unit === hero || unit === foe) && selected.includes(unit) ? 1 : 0;
        expect(object(unit).counters.level ?? 0).toBe(level);
        if (unit === hero || unit === foe) expect(stat(unit, "level")).toBe(level);
        expect(object(unit).counters.buff ?? 0).toBe(
          (unit === blue || unit === red) && selected.includes(unit) ? 1 : 0,
        );
      }
    });
