import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { theLookingGlass } from "../../DTR/items/the-looking-glass.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { ripplesOfAtrophy } from "./ripples-of-atrophy.ts";
import { proveClassBonusEfficiency } from "../../../testing/class-bonus-efficiency.ts";

/** @covers u0yaub9dal-a1 */
describe("ripplesOfAtrophy — Class Bonus Efficiency", () => {
  proveClassBonusEfficiency({ card: ripplesOfAtrophy, printedCost: 6 });
});

/** @covers u0yaub9dal-a2 */
for (const matching of [true, false])
  for (const n of [0, 1, 3])
    it(`chooses non-champions on both sides without targeting them, class=${matching}, count=${n}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(ripplesOfAtrophy, {
        level: 3,
        matching,
        reserve: 7,
        zones: { hand: [ripplesOfAtrophy], field: [trainingSword, giantTortoise] },
        opponent: { field: [theLookingGlass, blitzMage] },
      });
      const targets = [
        q.card(theLookingGlass),
        p.card(trainingSword),
        q.card(blitzMage),
        p.card(giantTortoise),
      ];
      activateFor(ripplesOfAtrophy, matching ? 3 : 6);
      passEffectsStack(game);
      for (const bad of [[p.zone("field")[0]!], [q.zone("field")[0]!], [targets[1]!, targets[1]!]])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            bad.map((r) => r.objectId),
          ),
        ).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        targets.slice(0, n).map((r) => r.objectId),
      );
      passEffectsStack(game);
      for (const [i, target] of targets.entries())
        expect(object(target).counters.wither ?? 0).toBe(i < n ? 2 : 0);
    });
