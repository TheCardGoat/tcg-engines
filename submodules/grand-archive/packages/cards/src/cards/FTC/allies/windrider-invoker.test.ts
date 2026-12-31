import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { windriderInvoker } from "./windrider-invoker.ts";
import { it, expect } from "vitest";

/** @covers lx6xwr42i6-a1 */
for (const amount of [2 - 1, 2, 2 + 1])
  for (const accept of [true, false])
    it(`requires all 2 enlighten counters before paying for the benefit, available=${amount}, accept=${accept}`, () => {
      const gain = entryConditionResponse("enlighten", {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: "enlighten",
        amount,
      });

      const { game, p, q, object, stat, activateFor } = cardScenario(windriderInvoker, {
        reserve: 4,
        zones: { hand: [gain, windriderInvoker], "main-deck": copies(3) },
        opponent: { "main-deck": copies(3) },
      });
      const hero = p.zone("field")[0]!,
        top = p.zone("main-deck")[0]!,
        source = p.card(windriderInvoker);
      p.activate(gain);
      passEffectsStack(game);
      activateFor(windriderInvoker, 3);
      passEffectsStack(game);
      if (amount >= 2 || currentDecision(game)) {
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      const paid = accept && amount >= 2;
      expect(object(hero).counters.enlighten ?? 0).toBe(amount - (paid ? 2 : 0));
      expect(object(top).zone).toBe(paid ? "hand" : "main-deck");
      expect(stat(source, "power")).toBe(paid ? 4 : 1);
      advanceToMain(game, q.id);
      expect(stat(source, "power")).toBe(1);
    });
