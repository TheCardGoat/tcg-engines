import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { songOfNurturing } from "../../DOA/actions/song-of-nurturing.ts";
import { describe, it, expect } from "vitest";
import { proveDelugeStats } from "../../../testing/deluge-stats.ts";
import { currentGroover } from "./current-groover.ts";

/** @covers 3lMV08BClz-a1 */
describe("currentGroover — Deluge", () => {
  proveDelugeStats(currentGroover, 3, 1, 0);
});

/** @covers 3lMV08BClz-a2 */
for (const song of [songOfNurturing, empoweringHarmony, favorableWinds])
  for (const own of [true, false])
    it(`mills the declared player on activating a Harmony or Melody, action=${song.slug}, own=${own}`, () => {
      const { p, q, game, pay } = cardScenario(currentGroover, {
        matching: false,
        reserve: 2,
        zones: { hand: [song], field: [currentGroover], "main-deck": copies(6) },
        opponent: { "main-deck": copies(6) },
      });
      const target = own ? p : q,
        deck = target.zone("main-deck");
      p.activate(song, { reservePayment: pay(song === favorableWinds ? 1 : 2) });
      const triggers = song !== favorableWinds;
      if (triggers) {
        expect(() =>
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-player": [p.card(currentGroover).objectId] },
          }),
        ).toThrow();
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-player": [target.id] },
        });
      }
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(target.zone("main-deck")).toEqual(deck.slice(triggers ? 3 : 0));
      expect((own ? q : p).zone("main-deck")).toHaveLength(6);
      if (triggers)
        expect(target.zone("graveyard")).toEqual(expect.arrayContaining(deck.slice(0, 3)));
    });
