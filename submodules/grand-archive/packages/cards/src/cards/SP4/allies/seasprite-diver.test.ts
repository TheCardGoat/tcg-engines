import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { seaspriteDiver } from "./seasprite-diver.ts";
import { it, expect } from "vitest";

/** @covers mxqsm4o98v-a1 */
/** @covers mxqsm4o98v-a2 */
for (const n of [0, 3, 4, 5])
  for (const own of [true, false]) {
    if (!own && !n) continue;
    it(`counts opposing graveyard cards and banishes from either graveyard, opposing=${n}, own=${own}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(seaspriteDiver, {
        reserve: 5,
        zones: { hand: [seaspriteDiver], graveyard: copies(5) },
        opponent: { graveyard: copies(n), banishment: copies(4) },
      });
      const target = (own ? p : q).zone("graveyard")[0]!;
      activateFor(seaspriteDiver, n >= 4 ? 3 : 4);
      passEffectsStack(game);
      announceTrigger(
        game,
        [target],
        [[p.card(seaspriteDiver)], [q.zone("banishment")[0]!]],
        "target-card",
      );
      expect(object(target).zone).toBe("graveyard");
      passEffectsStack(game);
      expect(object(target).zone).toBe("banishment");
      expect((own ? p : q).zone("graveyard")).toHaveLength((own ? 5 : n) - 1);
    });
  }
