import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { prudentNock } from "../../P25/actions/prudent-nock.ts";
import { steadyVerse } from "../../FTC/actions/steady-verse.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { musicAficionado } from "./music-aficionado.ts";
import { it, expect } from "vitest";

/** @covers FDWU3lJg0u-a1 */
for (const prior of [empoweringHarmony, steadyVerse, prudentNock])
  for (const sameTurn of [true, false])
    it(`discounts on this turn's Melody or Harmony activation, prior=${prior.slug}, same turn=${sameTurn}`, () => {
      const { game, p, object, pay, activateFor } = cardScenario(musicAficionado, {
        reserve: 7,
        zones: { hand: [prior, musicAficionado], "main-deck": copies(5) },
        opponent: { "main-deck": copies(4) },
      });
      p.activate(prior, { reservePayment: pay(2) });
      passEffectsStack(game);
      if (prior === prudentNock && game.state.decision)
        answerDecision(game, "resolve-optional-effect", false);
      if (!sameTurn) advanceToMain(game, p.id, game.state.turn.number);
      activateFor(musicAficionado, sameTurn && prior !== prudentNock ? 1 : 4);
      passEffectsStack(game);
      expect(object(p.card(musicAficionado)).zone).toBe("field");
    });
