import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { cleansingReunion } from "./cleansing-reunion.ts";

/** @covers xpnjvt9y59-a1 */
describe("Cleansing Reunion — Imbue keyword", () => {
  proveImbueKeyword({
    card: cleansingReunion,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers xpnjvt9y59-a2 */
for (const mode of ["imbued", "unrevealed", "short"])
  for (const size of [0, 2, 3, 5, 6, 8])
    for (const own of [true, false])
      it(`the chosen player banishes three or six, or all if short, ${mode}, graveyard=${size}, own=${own}`, () => {
        const graves = copies(size, blitzMage),
          other = [giantTortoise];
        const { game, p, q, object } = cardScenario(cleansingReunion, {
          zones: {
            hand: [cleansingReunion, reclaim, mode === "short" ? giantTortoise : reclaim],
            graveyard: own ? graves : other,
          },
          opponent: { graveyard: own ? other : graves },
        });
        const target = own ? p : q,
          rest = own ? q : p,
          spell = p.card(cleansingReunion),
          eligible = target.zone("graveyard"),
          required = mode === "imbued" ? 6 : 3;
        const reservePayment = p
          .zone("hand")
          .filter((r) => r.objectId !== spell.objectId)
          .map((r) => ({ kind: "card" as const, cardId: r.objectId }));
        p.activate(spell, {
          reservePayment,
          revealForImbue: mode !== "unrevealed",
          targets: { "target-player": [target.id] },
        });
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(
          mode === "imbued",
        );
        passEffectsStack(game);
        const chosen = eligible.slice(-required);
        if (size > required) {
          expect(currentDecision(game)).toMatchObject({
            kind: "resolve-effect-choice",
            playerId: target.id,
          });
          for (const invalid of [
            chosen.slice(1),
            eligible,
            [rest.zone("graveyard")[0]!, ...chosen.slice(1)],
          ])
            expect(() =>
              answerDecision(
                game,
                "resolve-effect-choice",
                invalid.map((r) => r.objectId),
              ),
            ).toThrow();
          answerDecision(
            game,
            "resolve-effect-choice",
            chosen.map((r) => r.objectId),
          );
          passEffectsStack(game);
        }
        expect(currentDecision(game)).toBeFalsy();
        for (const ref of eligible)
          expect(object(ref).zone).toBe(chosen.includes(ref) ? "banishment" : "graveyard");
        expect(object(rest.card(giantTortoise, { zone: "graveyard" })).zone).toBe("graveyard");
        expect(object(spell).zone).toBe("graveyard");
      });
