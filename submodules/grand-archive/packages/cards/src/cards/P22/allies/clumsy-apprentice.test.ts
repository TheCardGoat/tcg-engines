import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { clumsyApprentice } from "./clumsy-apprentice.ts";
import { it, expect } from "vitest";

/** @covers LZ8JpWj27h-a1 */
for (const prevent of [true, false])
  it(`draws once even when the champion prevents both damage, prevent=${prevent}`, () => {
    const { p, q, game, object, pay, activateFor } = cardScenario(clumsyApprentice, {
      reserve: 3,
      zones: { hand: [clumsyApprentice, aeneanWard], "main-deck": copies(3) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      top = p.zone("main-deck")[0]!;
    activateFor(clumsyApprentice, 2);
    resolveEntryTop(game);
    expect(object(hero).damage).toBe(0);
    expect(object(top).zone).toBe("main-deck");
    if (prevent)
      p.activate(aeneanWard, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(1) });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(prevent ? 0 : 2);
    expect(object(foe).damage).toBe(0);
    expect(object(top).zone).toBe("hand");
    expect(p.zone("main-deck")).toHaveLength(2);
  });
