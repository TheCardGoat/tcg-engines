import {
  answerDecision,
  currentDecision,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { fannedSynchron } from "../items/fanned-synchron.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { aeneanCyclone } from "./aenean-cyclone.ts";
import { proveClassBonusEfficiency } from "../../../testing/class-bonus-efficiency.ts";

/** @covers eCxOH7BgsS-a1 */
describe("aeneanCyclone — Class Bonus Efficiency", () => {
  proveClassBonusEfficiency({ card: aeneanCyclone, printedCost: 13 });
});

/** @covers eCxOH7BgsS-a2 */
for (const count of [0, 1, 3])
  it(`banishes itself and creates a separate return for each of ${count} chosen non-champions`, () => {
    const { game, p, q, object, pay } = cardScenario(aeneanCyclone, {
      reserve: 13,
      zones: { field: [giantTortoise], hand: [aeneanCyclone] },
      opponent: { field: [trainingSword, blitzMage, fannedSynchron] },
    });
    const spell = p.card(aeneanCyclone),
      all = [p.card(giantTortoise), q.card(trainingSword), q.card(blitzMage)],
      chosen = all.slice(0, count);
    const cast = (targets: typeof all) =>
      p.activate(spell, {
        reservePayment: pay(13),
        targets: { "target-1": targets.map((c) => c.objectId) },
      });
    const before = game.state;
    expect(() => cast([p.zone("field")[0]!])).toThrow();
    expect(() => cast([all[0]!, all[0]!])).toThrow();
    expect(game.state).toEqual(before);
    cast(count ? [...chosen, q.card(fannedSynchron)] : []);
    passEffectsStack(game);
    expect(object(spell).zone).toBe("banishment");
    expect(object(q.card(fannedSynchron)).zone).toBe("field");
    expect(all.map((c) => object(c).zone)).toEqual(
      all.map((_, i) => (i < count ? "banishment" : "field")),
    );
    advanceToPhase(game, p.id, "end");
    if (count > 1) {
      const order = currentDecision(game);
      if (order?.kind !== "order-triggered-abilities")
        throw new Error("Missing separate return triggers");
      expect(order.playerId).toBe(p.id);
      expect(order.pendingTriggerIds).toHaveLength(count);
      answerDecision(game, "order-triggered-abilities", order.pendingTriggerIds);
    }
    expect(game.state.stack).toHaveLength(count);
    passEffectsStack(game);
    expect(all.map((c) => object(c).zone)).toEqual(["field", "field", "field"]);
    expect(object(spell).zone).toBe("banishment");
  });
