import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { connivingPlans } from "./conniving-plans.ts";
import { proveMillResolution } from "../../../testing/mill-resolution.ts";

/** @covers 2b2w1ydw5z-a1 */
describe("conniving-plans — mill", () => {
  proveMillResolution(connivingPlans, 2, "own");
});

/** @covers 2b2w1ydw5z-a2 */
for (const water of [1, 2, 3])
  it(`counts the two milled cards before checking Deluge, initial water=${water}`, () => {
    const { game, p, object, activateFor } = cardScenario(connivingPlans, {
      reserve: 3,
      zones: {
        graveyard: [...copies(water, giantTortoise), blitzMage],
        hand: [connivingPlans],
        "main-deck": copies(4, giantTortoise),
      },
      opponent: { graveyard: [giantTortoise] },
    });
    const hero = p.zone("field")[0]!,
      top = p.zone("main-deck");
    activateFor(connivingPlans, 2);
    passEffectsStack(game);
    expect(top.map((c) => object(c).zone)).toEqual([
      "graveyard",
      "graveyard",
      water >= 2 ? "memory" : "main-deck",
      "main-deck",
    ]);
    expect(object(hero).counters.preparation ?? 0).toBe(water >= 2 ? 1 : 0);
  });
