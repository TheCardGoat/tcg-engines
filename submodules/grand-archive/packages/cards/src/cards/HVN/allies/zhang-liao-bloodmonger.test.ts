import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { zhangLiaoBloodmonger } from "./zhang-liao-bloodmonger.ts";
import { it, expect } from "vitest";

/** @covers w822tmc0yc-a2 */
/** @covers w822tmc0yc-a3 */
for (const matching of [true, false])
  for (const accept of [true, false])
    it(`may recover on entry and checks for zero damage at recollection, class=${matching}, recover=${accept}`, () => {
      const { game, p, pay, object } = cardScenario(zhangLiaoBloodmonger, {
        matching,
        life: 30,
        reserve: 6,
        zones: { hand: [zhangLiaoBloodmonger, nascentBlast], "main-deck": copies(6) },
        opponent: { "main-deck": copies(3) },
      });
      const hero = p.zone("field")[0]!,
        deck = p.zone("main-deck");
      p.activate(nascentBlast, {
        targets: { "target-1": [hero.objectId] },
        reservePayment: pay(3),
      });
      passEffectsStack(game);
      p.activate(zhangLiaoBloodmonger, { reservePayment: pay(3) });
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(accept ? 0 : 3);
      advanceToPhase(game, p.id, "recollection", game.state.turn.number);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(matching && accept ? 20 : accept ? 0 : 3);
      expect(p.zone("main-deck")).toEqual(deck.slice(matching && accept ? 3 : 0));
    });
