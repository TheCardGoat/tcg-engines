import { suitedTotals, playSuitedAce } from "../../../testing/cardistry-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { rougeAceOfHearts } from "./rouge-ace-of-hearts.ts";
import { it, expect } from "vitest";

/** @covers h68dr63eo5-a1 */
for (const { total, count, field } of suitedTotals)
  it(`deals damage only for an exact Suited total, total=${total}`, () => {
    const { game, p, q, object, source } = playSuitedAce(rougeAceOfHearts, field);
    const foe = q.zone("field")[0]!;
    if (count) {
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [source.objectId, foe.objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [foe.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(foe).damage).toBe(2 * count);
    expect(object(p.zone("field")[0]!).damage).toBe(0);
  });
