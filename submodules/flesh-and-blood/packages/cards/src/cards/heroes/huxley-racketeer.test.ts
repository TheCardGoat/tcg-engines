import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { huxleyRacketeer } from "./huxley-racketeer.ts";
import { dash } from "../heroes/dash.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { snatchRed } from "../actions/snatch.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Huxley, Racketeer (OBK071) AAA", () => {
  it.each([
    [prowlRed, "accept", true],
    [prowlRed, "decline", false],
    [snatchRed, "accept", false],
  ] as const)("checks stealth and the tap choice for %s / %s", (top, optionals, granted) => {
    const game = FabTestEngine.start(
      { hero: huxleyRacketeer, hand: [zeroToSixtyRed], deck: 6, deckTop: [top], actionPoints: 1 },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Huxley = game.as(huxleyRacketeer);
    Huxley.playAttack(zeroToSixtyRed, { boost: true, optionals });
    game.closeCombat({ optionals });
    expectFabPlayer(Huxley).toHaveAP(0);
    expectFabCard(Huxley, top).toBeIn("banished");
    if (granted) {
      expectFabCard(Huxley, huxleyRacketeer).toBeTapped();
      Huxley.playAttack(top, { from: "banished" });
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(13);
    } else {
      expect(() => Huxley.play(top, { from: "banished" })).toThrow();
    }
  });
});
