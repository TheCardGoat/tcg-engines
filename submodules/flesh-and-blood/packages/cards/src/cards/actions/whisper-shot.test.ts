import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { whisperShotRed, whisperShotYellow, whisperShotBlue } from "./whisper-shot.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { deathDealer } from "../weapons/death-dealer.ts";

describe("Whisper Shot (OBK083) AAA", () => {
  describe.each([
    [whisperShotRed, 4],
    [whisperShotYellow, 3],
    [whisperShotBlue, 2],
  ] as const)("%s", (card, power) => {
    it("is a stealth attack from arsenal with a bow", () => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [],
          weapon1: [deathDealer],
          arsenal: [card],
          deck: 6,
          actionPoints: 1,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      game.as(bravo).playAttack(card, { from: "arsenal" });
      expectCombat(game).toHaveKeyword("stealth");
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(20 - power);
    });
    it("cannot be shot from hand", () => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [card], weapon1: [deathDealer], deck: 6, actionPoints: 1 },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      expect(() => game.as(bravo).playAttack(card)).toThrow();
      expectFabCard(game.as(bravo), card).toBeIn("hand");
    });
  });
});
