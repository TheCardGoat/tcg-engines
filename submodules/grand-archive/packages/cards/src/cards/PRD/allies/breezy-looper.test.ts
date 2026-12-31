import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { featheryTune } from "../../HVN/actions/feathery-tune.ts";
import { mistResonance } from "../../DOA/actions/mist-resonance.ts";
import { songOfNurturing } from "../../DOA/actions/song-of-nurturing.ts";
import { breezyLooper } from "./breezy-looper.ts";
import { it, expect } from "vitest";

/** @covers hWgb4jDmEg-a1 */
for (const level of [0, 1, 2])
  for (const harmony of [true, false])
    it(`moves a friendly Harmony or Melody from graveyard to memory at level one, level=${level}, harmony=${harmony}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(breezyLooper, {
        reserve: 5,
        level,
        zones: {
          hand: [breezyLooper],
          graveyard: [mistResonance, songOfNurturing, blitzMage],
          banishment: [featheryTune],
        },
        opponent: { graveyard: [mistResonance] },
      });
      const selected = p.card(harmony ? mistResonance : songOfNurturing),
        other = p.card(harmony ? songOfNurturing : mistResonance);
      activateFor(breezyLooper, 4);
      passEffectsStack(game);
      if (level >= 1) {
        announceTrigger(
          game,
          [selected],
          [[p.card(blitzMage)], [q.card(mistResonance)], [p.card(featheryTune)], [selected, other]],
          "target-card",
        );
        passEffectsStack(game);
      }
      expect(object(selected).zone).toBe(level >= 1 ? "memory" : "graveyard");
      expect(object(other).zone).toBe("graveyard");
      expect(p.zone("memory")).toHaveLength(level >= 1 ? 5 : 4);
    });
