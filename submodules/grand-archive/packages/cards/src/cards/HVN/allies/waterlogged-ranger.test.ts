import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { waterloggedRanger } from "./waterlogged-ranger.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers 3w5wskifp2-a1 */
describe("Waterlogged Ranger Ranged", () => {
  proveRangedAlly({ card: waterloggedRanger, power: 2, ranged: 2, classBonus: false });
});

/** @covers 3w5wskifp2-a2 */
for (const water of [2, 3, 4])
  it(`requires three Water cards in the friendly graveyard for Distant on entry, water=${water}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(waterloggedRanger, {
      reserve: 4,
      zones: { hand: [waterloggedRanger], graveyard: [...copies(water, giantTortoise), blitzMage] },
      opponent: { graveyard: copies(3, giantTortoise), "main-deck": copies(3) },
    });
    const ally = p.card(waterloggedRanger);
    activateFor(ally, 3);
    passEffectsStack(game);
    expect(object(ally).states.has("distant")).toBe(water >= 3);
    advanceToMain(game, q.id);
    expect(object(ally).states.has("distant")).toBe(false);
  });
