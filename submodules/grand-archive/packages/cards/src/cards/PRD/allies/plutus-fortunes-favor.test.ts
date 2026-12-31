import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { plutusFortunesFavor } from "./plutus-fortunes-favor.ts";
import { proveAdditionalCardMoveCost } from "../../../testing/additional-card-move-cost.ts";

/** @covers bgbhr5vm38-a1 */
describe("plutusFortunesFavor — additional card payment", () => {
  proveAdditionalCardMoveCost(plutusFortunesFavor, 1, false);
});

/** @covers bgbhr5vm38-a2 */
for (const matching of [true, false])
  for (const influence of [3, 4, 5])
    it(`gives power and unpreventable damage only at four influence or less with Class Bonus, ${influence}, class=${matching}`, () => {
      const { p, q, game, stat, object } = cardScenario(plutusFortunesFavor, {
        matching,
        zones: { field: [plutusFortunesFavor], hand: copies(influence - 1), memory: [blitzMage] },
        opponent: { hand: [waterBarrier, ...copies(3)] },
      });
      const plutus = p.card(plutusFortunesFavor),
        foe = q.zone("field")[0]!,
        active = matching && influence <= 4;
      expect(stat(plutus, "power")).toBe(active ? 4 : 2);
      p.declareAttack(plutus, foe);
      p.pass();
      q.activate(waterBarrier, {
        reservePayment: q
          .cards(woodlandSquirrels)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(active ? 4 : 1);
    });
