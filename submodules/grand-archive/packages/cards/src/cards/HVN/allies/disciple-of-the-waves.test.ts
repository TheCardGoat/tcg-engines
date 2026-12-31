import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { discipleOfTheWaves } from "./disciple-of-the-waves.ts";
import { it, expect } from "vitest";

/** @covers m9sfzj5d1i-a1 */
for (const n of [0, 2, 3, 4])
  it(`Deluge counts only Water cards in the controller's graveyard, count=${n}`, () => {
    const { game, p, object, activateFor } = cardScenario(discipleOfTheWaves, {
      reserve: 4,
      zones: {
        hand: [discipleOfTheWaves],
        graveyard: [...copies(n, giantTortoise), ...copies(3)],
        banishment: [giantTortoise],
      },
      opponent: { graveyard: copies(3, giantTortoise) },
    });
    activateFor(discipleOfTheWaves, n >= 3 ? 2 : 3);
    passEffectsStack(game);
    expect(object(p.card(discipleOfTheWaves)).zone).toBe("field");
  });
