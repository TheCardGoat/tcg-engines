import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { greenSlime } from "../../FTC/allies/green-slime.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { spiritedFalconer } from "./spirited-falconer.ts";

/** @covers a5igwbsmks-a1 */
describe("Spirited Falconer Fast Activation", () => {
  proveClassBonusFastActivation(spiritedFalconer, "none");
});

/** @covers a5igwbsmks-a2 */
for (const matching of [true, false])
  for (const count of [0, 1, 2])
    it(`buffs up to two Animal or Beast targets on either side, class=${matching}, count=${count}`, () => {
      const { p, q, game, pay, object } = cardScenario(spiritedFalconer, {
        matching,
        reserve: 2,
        zones: { hand: [spiritedFalconer], field: [giantTortoise, blitzMage] },
        opponent: { field: [greenSlime, galesMare] },
      });
      p.activate(spiritedFalconer, { reservePayment: pay(2) });
      passEffectsStack(game);
      const eligible = [p.card(giantTortoise), q.card(greenSlime), q.card(galesMare)];
      if (matching) {
        announceTrigger(game, eligible.slice(0, count), [
          eligible,
          [eligible[0]!, eligible[0]!],
          [p.card(blitzMage)],
          [p.card(spiritedFalconer)],
        ]);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      for (const [i, target] of eligible.entries())
        expect(object(target).counters.buff ?? 0).toBe(matching && i < count ? 1 : 0);
    });
