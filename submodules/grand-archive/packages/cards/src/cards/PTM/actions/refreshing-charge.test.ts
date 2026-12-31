import { damageScenario } from "../../../testing/damage-scenario.ts";
import { finishOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { refreshingCharge } from "./refreshing-charge.ts";

/** @covers TZxw1pPmHD-a2 */
describe("Refreshing Charge — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: refreshingCharge });
});

/** @covers TZxw1pPmHD-a1 */
for (const damage of [2, 4])
  for (const load of [true, false])
    it(`recovers up to three damage before the optional load, load=${load}, damage=${damage}`, () => {
      const { p, q, game, object, activateFor } = damageScenario(refreshingCharge, damage, {
        reserve: 4,
        zones: {
          hand: [refreshingCharge],
          field: [trainingSword, trivariateDream],
          "main-deck": copies(3),
        },
        opponent: { field: [trivariateDream] },
      });
      const source = p.card(refreshingCharge),
        host = p.card(trivariateDream);
      activateFor(refreshingCharge, 2);
      passEffectsStack(game);
      expect(object(p.zone("field")[0]!).damage).toBe(Math.max(0, damage - 3));
      finishOptionalAetherwingLoad(game, source.objectId, host.objectId, load, [
        p.card(trainingSword).objectId,
        q.card(trivariateDream).objectId,
      ]);

      expect(game.state.decision).toBeNull();
      if (load) {
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!;
        p.declareAttack(hero, foe, { weaponIds: [host.objectId] });
        expect(object(source).zone).toBe("intent");
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(2);
        expect(object(source).zone).toBe("graveyard");
      }
    });
