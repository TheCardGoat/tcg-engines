import {
  answerDecision,
  currentDecision,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { scorchingImperilment } from "./scorching-imperilment.ts";

/** @covers aj7pz79wsp-a1 */
describe("Scorching Imperilment — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: scorchingImperilment, discount: 2 });
});

/** @covers aj7pz79wsp-a2 */
for (const accept of [true, false])
  it(`gives each turn player their own end phase discard, first accepts=${accept}`, () => {
    const { game, p, q, object } = cardScenario(scorchingImperilment, {
      zones: { field: [scorchingImperilment], hand: copies(2), "main-deck": copies(5) },
      opponent: { hand: copies(2), "main-deck": copies(5) },
    });
    for (const actor of [p, q]) {
      advanceToPhase(game, actor.id, "end");
      const draw = actor.zone("main-deck")[0]!,
        discard = actor.zone("hand")[0]!,
        take = actor === p ? accept : !accept;
      passEffectsStack(game);
      expect(currentDecision(game)?.playerId).toBe(actor.id);
      answerDecision(game, "resolve-optional-effect", take);
      if (take) {
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [
            (actor === p ? q : p).zone("hand")[0]!.objectId,
          ]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [discard.objectId]);
      }
      passEffectsStack(game);
      expect(object(discard).zone).toBe(take ? "graveyard" : "hand");
      expect(object(draw).zone).toBe(take ? "hand" : "main-deck");
    }
  });
