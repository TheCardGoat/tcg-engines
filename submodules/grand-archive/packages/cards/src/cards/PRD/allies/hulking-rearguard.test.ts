import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { hydroguardRetainer } from "../../AMB/allies/hydroguard-retainer.ts";
import { hulkingRearguard } from "./hulking-rearguard.ts";
import { it, expect } from "vitest";

/** @covers JzWfOQUzG5-a1 */
for (const matching of [true, false])
  for (const taunt of [true, false])
    it(`class discount requires a friendly unit with taunt, class=${matching}, taunt=${taunt}`, () => {
      const { game, p, object, activateFor } = cardScenario(hulkingRearguard, {
        matching,
        reserve: 6,
        zones: {
          hand: [hulkingRearguard],
          field: [taunt ? hydroguardRetainer : giantTortoise],
          graveyard: [hydroguardRetainer],
        },
        opponent: { field: [hydroguardRetainer] },
      });
      activateFor(hulkingRearguard, matching && taunt ? 3 : 5);
      passEffectsStack(game);
      expect(object(p.card(hulkingRearguard)).zone).toBe("field");
    });
