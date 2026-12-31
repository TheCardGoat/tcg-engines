import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import {
  answerDecision,
  currentDecision,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { speedPotion } from "../items/speed-potion.ts";
import { starlitApothecary } from "./starlit-apothecary.ts";
import { it, expect } from "vitest";

/** @covers ShQkyQMBCT-a1 */
for (const name of ["Arisanna", "Other"])
  for (const chosen of [speedPotion, manaroot])
    for (const payer of [0, 1, 2])
      it(`copies a Potion or Herb unless an opponent pays, ${name}, ${chosen.slug}, payer=${payer}`, () => {
        const { p, q, r, game, object } = pantheon(starlitApothecary, {
          championLine: [lineageTestChampion(name, 0)],
          firstPlayer: "playerTwo",
          zones: { field: [starlitApothecary, chosen] },
          second: { hand: copies(4), field: [chosen] },
          third: { hand: copies(4) },
        });
        const initial = p.card(chosen);
        advanceToPhase(game, p.id, "recollection");
        if (name === "Arisanna") {
          announceTrigger(
            game,
            [initial],
            [[p.card(starlitApothecary)], [q.card(chosen)]],
            "copied-object",
          );
          for (const [index, opponent] of [q, r].entries()) {
            passEffectsStack(game);
            expect(currentDecision(game)?.playerId).toBe(opponent.id);
            const payment = (n: number) => ({
              reservePayment: opponent
                .zone("hand")
                .slice(0, n)
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
            expect(() => answerDecision(game, "resolve-effect-payment", payment(3))).toThrow();
            const pay = payer === index + 1;
            answerDecision(game, "resolve-effect-payment", pay ? payment(4) : false);
            if (pay) break;
          }
        }
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        const tokens = p
          .cards(chosen, { zone: "field" })
          .filter((r) => r.objectId !== initial.objectId);
        expect(tokens).toHaveLength(name === "Arisanna" && !payer ? 1 : 0);
        expect(object(initial).activationStates.has("brewed")).toBe(false);
        if (tokens.length) {
          expect(object(tokens[0]!).isToken).toBe(true);
          expect(object(tokens[0]!).activationStates.has("brewed")).toBe(chosen === speedPotion);
        }
      });
