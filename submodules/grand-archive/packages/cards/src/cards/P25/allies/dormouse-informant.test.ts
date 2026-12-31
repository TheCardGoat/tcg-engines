import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { dormouseInformant } from "./dormouse-informant.ts";
import { it, expect } from "vitest";

/** @covers aWjXOw4mVK-a1 */
for (const ready of [true, false])
  it(`grants one counter only if the champion has none, already prepared=${ready}`, () => {
    const { game, p, object, activateFor } = cardScenario(dormouseInformant, {
      reserve: 6,
      zones: { hand: [dormouseInformant, elucidatePlans] },
    });
    if (ready) {
      activateFor(elucidatePlans, 2);
      passEffectsStack(game);
    }
    activateFor(dormouseInformant, 3);
    passEffectsStack(game);
    expect(object(p.zone("field")[0]!).counters.preparation).toBe(ready ? 2 : 1);
  });
