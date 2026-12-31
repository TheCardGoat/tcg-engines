import { omenScenario } from "../../../testing/omen-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { flammeSorcel } from "./flamme-sorcel.ts";
import { it, expect } from "vitest";

/** @covers j6er6z99sv-a1 */
for (const marked of [false, true])
  for (const equal of [true, false])
    it(`draws again only on a matching reserve cost among own omens, marked=${marked}, equal=${equal}`, () => {
      const { game, p, pay, object } = omenScenario(flammeSorcel, [blitzMage], {
        marked,
        reserve: 2,
        zones: {
          hand: [flammeSorcel, giantTortoise],
          "main-deck": [nascentBlast, woodlandSquirrels],
        },
        opponent: { banishment: [giantTortoise] },
      });
      const [first, second] = p.zone("main-deck");
      p.activate(flammeSorcel, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(first!).zone).toBe("hand");
      answerDecision(game, "resolve-effect-choice", [
        (equal ? first! : p.card(giantTortoise)).objectId,
      ]);
      passEffectsStack(game);
      expect(object(second!).zone).toBe(marked && equal ? "hand" : "main-deck");
      expect(object(first!).zone).toBe(equal ? "graveyard" : "hand");
    });
