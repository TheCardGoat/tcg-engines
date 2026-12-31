import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { weaponsmith } from "./weaponsmith.ts";
import { it, expect } from "vitest";

/** @covers 6gN5KjqRW5-a1 */
for (const matching of [true, false])
  for (const weapon of [true, false])
    it(`repairs only a friendly weapon in its controller’s recollection phase, class=${matching}, weapon=${weapon}`, () => {
      const { p, q, game, object } = cardScenario(weaponsmith, {
        matching,
        zones: {
          field: [weaponsmith, giantTortoise, ...(weapon ? [trainingSword] : [])],
          "main-deck": copies(3),
        },
        opponent: { field: [trainingSword], "main-deck": copies(3) },
      });
      const other = q.card(trainingSword);
      advanceToPhase(game, q.id, "recollection");
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      advanceToPhase(game, p.id, "recollection");
      if (weapon && matching) {
        const target = p.card(trainingSword);
        announceTrigger(game, [target], [[], [other], [p.card(giantTortoise)]]);
        expect(object(target).counters.durability).toBe(2);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      if (weapon) expect(object(p.card(trainingSword)).counters.durability).toBe(matching ? 3 : 2);
      expect(object(other).counters.durability).toBe(2);
    });
