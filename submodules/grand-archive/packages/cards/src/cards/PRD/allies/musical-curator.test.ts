import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { songOfNurturing } from "../../DOA/actions/song-of-nurturing.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { musicalCurator } from "./musical-curator.ts";
import { it, expect } from "vitest";

/** @covers l65WqDzBMt-a1 */
for (const subtype of ["HARMONY", "MELODY"])
  for (const position of [12, 13])
    it(`scavenges only the selected subtype, ${subtype}, position=${position}`, () => {
      const [wanted, other] =
        subtype === "HARMONY"
          ? [empoweringHarmony, songOfNurturing]
          : [songOfNurturing, empoweringHarmony];
      const { p, game, activateFor } = cardScenario(musicalCurator, {
        reserve: 4,
        zones: {
          hand: [musicalCurator],
          "main-deck": [...copies(position - 1, other), wanted, other],
        },
      });
      const deck = p.zone("main-deck");
      activateFor(musicalCurator, 3);
      const initialHand = p.zone("hand");
      passEffectsStack(game);
      for (const invalid of [["SPELL"], ["HARMONY", "MELODY"], []])
        expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
      answerDecision(game, "resolve-effect-choice", [subtype]);
      passEffectsStack(game);
      expect(p.zone("hand")).toEqual(position === 12 ? [...initialHand, deck[11]] : initialHand);
      expect(p.zone("main-deck")[0]).toEqual(deck[12]);
    });
