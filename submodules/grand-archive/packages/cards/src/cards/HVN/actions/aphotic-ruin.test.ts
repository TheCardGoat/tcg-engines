import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { aphoticRuin } from "./aphotic-ruin.ts";
import { it, expect } from "vitest";

/** @covers g9g8lun4ol-a1 */
for (const name of ["Diao Chan", "Other"])
  for (const level of [0, 2, 7])
    for (const save of [true, false])
      it(`gates only Efficiency and demands payment for all four Wither counters, name=${name}, level=${level}, pay=${save}`, () => {
        const { game, p, q, object, pay, activateFor } = cardScenario(aphoticRuin, {
          name,
          level,
          reserve: 7,
          zones: { hand: [aphoticRuin], "main-deck": copies(6) },
          opponent: { field: [giantTortoise], hand: copies(4), "main-deck": copies(6) },
        });
        const target = q.card(giantTortoise),
          cost = name === "Diao Chan" ? Math.max(0, 6 - level) : 6;
        for (const player of [p, q])
          expect(() =>
            p.activate(aphoticRuin, {
              reservePayment: pay(cost),
              targets: { "target-1": [player.zone("field")[0]!.objectId] },
            }),
          ).toThrow();
        activateFor(aphoticRuin, cost, { targets: { "target-1": [target.objectId] } });
        passEffectsStack(game);
        expect(object(target).counters.wither).toBe(4);
        advanceToMain(game, q.id);
        passEffectsStack(game);
        expect(currentDecision(game)?.playerId).toBe(q.id);
        const payment = q
          .zone("hand")
          .slice(0, 4)
          .map((r) => ({ kind: "card", cardId: r.objectId }));
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: payment.slice(0, 3) }),
        ).toThrow();
        answerDecision(game, "resolve-effect-payment", save ? { reservePayment: payment } : false);
        passEffectsStack(game);
        if (save)
          answerDecision(game, "resolve-counter-allocation", {
            allocations: [{ objectId: target.objectId, amount: 4 }],
          });
        passEffectsStack(game);
        expect(currentDecision(game)).toBeFalsy();
        expect(object(target).zone).toBe(save ? "field" : "graveyard");
        expect(object(target).counters.wither ?? 0).toBe(0);
      });
