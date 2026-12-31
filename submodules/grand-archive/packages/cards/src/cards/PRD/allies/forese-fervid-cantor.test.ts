import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { currentGroover } from "./current-groover.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { musicAficionado } from "./music-aficionado.ts";
import { songOfNurturing } from "../../DOA/actions/song-of-nurturing.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { foreseFervidCantor } from "./forese-fervid-cantor.ts";
import { it, expect } from "vitest";

/** @covers BoQUtdry1C-a1 */
for (const action of [empoweringHarmony, songOfNurturing])
  for (const rest of [true, false])
    for (const position of [5, 6])
      it(`rests for a non-advanced Resonator costing at most three, ${action.slug}, rest=${rest}, position=${position}`, () => {
        const { p, game, object, pay } = cardScenario(foreseFervidCantor, {
          matching: false,
          reserve: 2,
          zones: {
            field: [foreseFervidCantor],
            hand: [action],
            "main-deck": [
              musicAficionado,
              blitzMage,
              ...copies(position - 3),
              currentGroover,
              ...copies(3),
            ],
          },
        });
        const deck = p.zone("main-deck");
        p.activate(action, { reservePayment: pay(2) });
        passEffectsStack(game);
        answerDecision(game, "resolve-optional-effect", rest);
        passEffectsStack(game);
        expect(object(p.card(foreseFervidCantor)).states.has("rested")).toBe(rest);
        expect(p.zone("hand")).toEqual([]);
        expect(object(deck[position - 1]!).zone).toBe(
          rest && position === 5 ? "field" : "main-deck",
        );
        for (const ref of deck.slice(0, position - 1)) expect(object(ref).zone).toBe("main-deck");
      });
