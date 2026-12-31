import { finishOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { constellationsBlessing } from "./constellations-blessing.ts";
import { proveElementAethercalling } from "../../../testing/element-aethercalling.ts";

/** @covers nypwwnirjk-a1 */
describe("constellations-blessing — Element Bonus Aethercalling", () =>
  proveElementAethercalling(constellationsBlessing));

/** @covers nypwwnirjk-a2 */
for (const matching of [true, false])
  for (const load of [true, false])
    it(`requires class to draw to hand before the optional load, load=${load}, class=${matching}`, () => {
      const { p, q, game, object, activateFor } = cardScenario(constellationsBlessing, {
        reserve: 4,
        matching,
        zones: {
          hand: [constellationsBlessing],
          field: [trainingSword, trivariateDream],
          "main-deck": copies(3),
        },
        opponent: { field: [trivariateDream] },
      });
      const source = p.card(constellationsBlessing),
        host = p.card(trivariateDream),
        top = p.zone("main-deck")[0]!;
      activateFor(constellationsBlessing, 1);
      passEffectsStack(game);
      expect(object(top).zone).toBe(matching ? "hand" : "main-deck");
      if (matching)
        finishOptionalAetherwingLoad(game, source.objectId, host.objectId, load, [
          p.card(trainingSword).objectId,
          q.card(trivariateDream).objectId,
        ]);
      else expect(object(source).zone).toBe("graveyard");
      expect(game.state.decision).toBeNull();
      if (matching && load) {
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!;
        p.declareAttack(hero, foe, { weaponIds: [host.objectId] });
        expect(object(source).zone).toBe("intent");
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(3);
        expect(object(source).zone).toBe("graveyard");
      }
    });
