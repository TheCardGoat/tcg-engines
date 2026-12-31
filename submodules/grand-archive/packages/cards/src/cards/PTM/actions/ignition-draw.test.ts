import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reposition } from "../../ALC/actions/reposition.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { prudentNock } from "../../P25/actions/prudent-nock.ts";
import { ignitionDraw } from "./ignition-draw.ts";
import { it, expect } from "vitest";

/** @covers RhSPMn8Lix-a1 */
/** @covers RhSPMn8Lix-a2 */
for (const distant of [true, false])
  for (const count of [0, 1, 2])
    it(`orders the leftovers and grants temporary permission for only the chosen Aethercharges, distant=${distant}, chosen=${count}`, () => {
      const { game, p, object, pay, activateFor } = cardScenario(ignitionDraw, {
        reserve: 9,
        zones: {
          hand: [ignitionDraw, reposition],
          banishment: [prudentNock],
          "main-deck": [
            prudentNock,
            giantTortoise,
            prudentNock,
            giantTortoise,
            prudentNock,
            giantTortoise,
            prudentNock,
            giantTortoise,
          ],
        },
        opponent: { "main-deck": copies(4) },
      });
      const deck = p.zone("main-deck"),
        old = p.card(prudentNock, { zone: "banishment" });
      if (distant) {
        p.activate(reposition, {
          targets: { "target-1": [p.zone("field")[0]!.objectId] },
          reservePayment: pay(1),
        });
        passEffectsStack(game);
      }
      activateFor(ignitionDraw, distant ? 1 : 3);
      passEffectsStack(game);
      const select = (indices: number[]) =>
        answerDecision(
          game,
          "resolve-effect-choice",
          indices.map((i) => deck[i]!.objectId),
        );
      for (const invalid of [[0, 2, 4], [1], [6], [0, 0]]) expect(() => select(invalid)).toThrow();
      const chosen = [4, 0].slice(0, count);
      select(chosen);
      const bottom = [5, 4, 3, 2, 1, 0].filter((i) => !chosen.includes(i));
      select(bottom);
      passEffectsStack(game);
      expect(p.zone("main-deck")).toEqual([6, 7, ...bottom].map((i) => deck[i]));
      for (const i of chosen) expect(object(deck[i]!).zone).toBe("banishment");
      const use = (card: typeof old) => p.activate(card, { reservePayment: pay(2) });
      expect(() => use(old)).toThrow();
      if (count) {
        use(deck[4]!);
        passEffectsStack(game);
        if (currentDecision(game)?.kind === "resolve-optional-effect")
          answerDecision(game, "resolve-optional-effect", false);
        passEffectsStack(game);
        expect(object(deck[4]!).zone).toBe("graveyard");
      }
      if (count === 2) {
        advanceToMain(game, p.id, game.state.turn.number);
        expect(() => use(deck[0]!)).toThrow();
        expect(object(deck[0]!).zone).toBe("banishment");
      }
    });
