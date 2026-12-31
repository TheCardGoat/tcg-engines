import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { prudentNock } from "../../P25/actions/prudent-nock.ts";
import { steadyVerse } from "../../FTC/actions/steady-verse.ts";
import { describe, it, expect } from "vitest";
import { mistralRanger } from "./mistral-ranger.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers lClyP34mj6-a2 */
describe("Mistral Ranger Ranged", () => {
  proveRangedAlly({ card: mistralRanger, power: 2, ranged: 2, classBonus: true });
});

/** @covers lClyP34mj6-a1 */
for (const matching of [true, false])
  for (const charge of [true, false])
    for (const sameTurn of [true, false])
      it(`applies the class discount for this turn's Aethercharge, class=${matching}, charge=${charge}, current=${sameTurn}`, () => {
        const prior = charge ? prudentNock : steadyVerse;
        const { game, p, object, pay, activateFor } = cardScenario(mistralRanger, {
          matching,
          reserve: 6,
          zones: { hand: [prior, mistralRanger], "main-deck": copies(5) },
          opponent: { "main-deck": copies(4) },
        });
        p.activate(prior, { reservePayment: pay(2) });
        passEffectsStack(game);
        if (charge && game.state.decision) answerDecision(game, "resolve-optional-effect", false);
        if (!sameTurn) advanceToMain(game, p.id, game.state.turn.number);
        activateFor(mistralRanger, matching && sameTurn && charge ? 2 : 3);
        passEffectsStack(game);
        expect(object(p.card(mistralRanger)).zone).toBe("field");
      });
