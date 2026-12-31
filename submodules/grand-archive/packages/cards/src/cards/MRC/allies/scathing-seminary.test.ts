import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { atmosArmorTypeHermes } from "../../PRD/allies/atmos-armor-type-hermes.ts";
import { scathingSeminary } from "./scathing-seminary.ts";
import { it, expect } from "vitest";

/** @covers aL5pGBcr7i-a1 */
for (const matching of [true, false])
  for (const reserve of [3, 4, 5])
    it(`checks Balance after payment and deals unpreventable spell damage, class=${matching}, starting reserve=${reserve}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(scathingSeminary, {
        matching,
        reserve,
        zones: { hand: [scathingSeminary] },
        opponent: { field: [atmosArmorTypeHermes], hand: [waterBarrier, ...copies(3)] },
      });
      const foe = q.zone("field")[0]!;
      activateFor(scathingSeminary, 2);
      passEffectsStack(game);
      if (matching) {
        announceTrigger(game, [foe], [[q.card(atmosArmorTypeHermes)], []]);
        p.pass();
        q.activate(waterBarrier, {
          reservePayment: q
            .cards(woodlandSquirrels)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
        passEffectsStack(game);
      }
      expect(p.zone("hand")).toHaveLength(reserve - 2);
      expect(object(foe).damage).toBe(matching && reserve === 4 ? 2 : 0);
    });
