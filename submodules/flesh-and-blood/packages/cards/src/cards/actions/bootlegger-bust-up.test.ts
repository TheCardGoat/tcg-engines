import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  bootleggerBustUpRed,
  bootleggerBustUpYellow,
  bootleggerBustUpBlue,
} from "./bootlegger-bust-up.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { madnessSpiralBlue } from "../actions/madness-spiral.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Bootlegger Bust-Up (OBK150) AAA", () => {
  it.each([
    [bootleggerBustUpRed, 6],
    [bootleggerBustUpYellow, 5],
    [bootleggerBustUpBlue, 4],
  ] as const)(
    "counts the non-Mechanologist banished by this attack alone, base %i",
    (card, power) => {
      for (const [boost, top, bonus, refund] of [
        [false, prowlRed, 0, 0],
        [true, prowlRed, 2, 0],
        [true, zeroToSixtyRed, 0, 1],
        [true, madnessSpiralBlue, 2, 1],
      ] as const) {
        const game = FabTestEngine.start(
          { hero: dash, hand: [card], deck: 6, deckTop: [top], actionPoints: 1, resourcePoints: 3 },
          { hero: bravo, life: 20, hand: [], deck: 6, deckTop: [snatchRed] },
          FAB_MANUAL_HARNESS,
        );
        const Dash = game.as(dash);
        Dash.playAttack(card, { boost });
        game.closeCombat();
        expectFabPlayer(game.as(bravo)).toHaveLife(20 - power - bonus);
        expectFabPlayer(Dash).toHaveAP(refund);
        expect(Dash.zone("banished")).toEqual(boost ? [top.canonicalId] : []);
      }
    },
  );
});
