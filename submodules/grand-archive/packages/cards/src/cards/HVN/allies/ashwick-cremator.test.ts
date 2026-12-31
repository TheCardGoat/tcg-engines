import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { ashwickCremator } from "./ashwick-cremator.ts";
import { it, expect } from "vitest";

/** @covers xwtkzqxfab-a1 */
for (const matching of [true, false])
  for (const hand of [0, 1])
    it(`damages both champions with class bonus and an empty hand, class=${matching}, hand=${hand}`, () => {
      const { game, p, q, object } = cardScenario(ashwickCremator, {
        matching,
        zones: { field: [ashwickCremator], hand: copies(hand), memory: copies(2) },
        opponent: { hand: copies(1) },
      });
      advanceToPhase(game, p.id, "end");
      passEffectsStack(game);
      for (const player of [p, q])
        expect(object(player.zone("field")[0]!).damage).toBe(matching && hand === 0 ? 2 : 0);
      expect(game.markedDamage(p.card(ashwickCremator).objectId)).toBe(0);
    });
