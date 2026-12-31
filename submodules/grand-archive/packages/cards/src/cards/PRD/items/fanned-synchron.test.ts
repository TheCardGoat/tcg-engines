import { powercell } from "../../MRC/tokens/powercell.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { productionCrawldroid } from "../allies/production-crawldroid.ts";
import { babyGreenSlime } from "../../P24/allies/baby-green-slime.ts";
import { fannedSynchron } from "./fanned-synchron.ts";
import { it, expect } from "vitest";

/** @covers 3h6eqjsLWG-a1 */
/** @covers 3h6eqjsLWG-a2 */
for (const enemy of [true, false])
  for (const wind of [true, false])
    it(`prevents suppression and damages only the opposing On Enter's controller, wind=${wind}, opposing=${enemy}`, () => {
      const { game, p, q, object, pay } = cardScenario(fannedSynchron, {
        definitions: [powercell],
        zones: {
          field: enemy ? [] : [fannedSynchron],
          hand: [babyGreenSlime, productionCrawldroid, giantTortoise],
        },
        opponent: { field: enemy ? [fannedSynchron] : [] },
        reserve: 9,
      });
      const own = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        item = (enemy ? q : p).card(fannedSynchron);
      p.activate(giantTortoise, { reservePayment: pay(4) });
      passEffectsStack(game);
      expect(object(own).damage).toBe(0);
      p.activate(wind ? babyGreenSlime : productionCrawldroid, {
        reservePayment: pay(wind ? 2 : 3),
      });
      passEffectsStack(game);
      if (wind) {
        announceTrigger(game, [item]);
        passEffectsStack(game);
      }
      expect(object(item).zone).toBe("field");
      expect(object(own).damage).toBe(enemy ? (wind ? 3 : 1) : 0);
      expect(object(foe).damage).toBe(0);
      expect(game.state.decision).toBeNull();
    });
