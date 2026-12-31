import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { poweredSentinel } from "./powered-sentinel.ts";
import { it, expect } from "vitest";

/** @covers nbrfnrow8i-a1 */
for (const matching of [true, false])
  it(`deals three to the friendly champion and summons one rested Powercell with Class Bonus, matching=${matching}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(poweredSentinel, {
      matching,
      reserve: 4,
      definitions: [powercell],
      zones: { hand: [poweredSentinel] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    activateFor(poweredSentinel, 3);
    p.pass();
    q.pass();
    expect(object(hero).damage).toBe(0);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(matching ? 3 : 0);
    expect(object(foe).damage).toBe(0);
    const tokens = p.cards(powercell);
    expect(tokens).toHaveLength(Number(matching));
    if (matching) {
      expect(object(tokens[0]!).isToken).toBe(true);
      expect(object(tokens[0]!).states.has("rested")).toBe(true);
    }
  });
