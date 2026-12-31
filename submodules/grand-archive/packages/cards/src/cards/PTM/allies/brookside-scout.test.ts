import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { resonantAether } from "../../DTR/actions/resonant-aether.ts";
import { prudentNock } from "../../P25/actions/prudent-nock.ts";
import { brooksideScout } from "./brookside-scout.ts";
import { it, expect } from "vitest";

/** @covers 9asvHr4bsz-a1 */
for (const water of [2, 3, 4])
  for (const load of [false, true])
    it(`checks Deluge and both selections before loading from graveyard, water=${water}, load=${load}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(brooksideScout, {
        reserve: 3,
        zones: {
          hand: [brooksideScout],
          field: [trainingSword, trivariateDream],
          graveyard: [prudentNock, resonantAether, ...copies(water, giantTortoise)],
        },
        opponent: { graveyard: [prudentNock], field: [trivariateDream] },
      });
      const source = p.card(prudentNock),
        host = p.card(trivariateDream);
      activateFor(brooksideScout, 2);
      passEffectsStack(game);
      if (water >= 3) {
        answerDecision(game, "resolve-optional-effect", load);
        passEffectsStack(game);
        if (load) {
          for (const invalid of [p.cards(giantTortoise)[0]!, q.card(prudentNock)])
            expect(() =>
              answerDecision(game, "resolve-effect-choice", [invalid.objectId]),
            ).toThrow();
          answerDecision(game, "resolve-effect-choice", [source.objectId]);
          passEffectsStack(game);
          for (const invalid of [p.card(trainingSword), q.card(trivariateDream)])
            expect(() =>
              answerDecision(game, "resolve-effect-choice", [invalid.objectId]),
            ).toThrow();
          answerDecision(game, "resolve-effect-choice", [host.objectId]);
          passEffectsStack(game);
        }
      }
      expect(game.state.decision).toBeNull();
      expect(object(source).zone).toBe(water >= 3 && load ? "loaded" : "graveyard");
      if (water >= 3 && load) expect(object(source).hostId).toBe(host.objectId);
      expect(object(p.card(resonantAether)).zone).toBe("graveyard");
    });
