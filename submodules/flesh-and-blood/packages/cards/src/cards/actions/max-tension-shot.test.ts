import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { maxTensionShotRed } from "./max-tension-shot.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { deathDealer } from "../weapons/death-dealer.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Max-Tension Shot (OBK207) AAA", () => {
  it.each([true, false])(
    "reveals the top card without moving it and grants go again only for red = %s",
    (red) => {
      const top = red ? snatchRed : nimblismBlue;
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [],
          weapon1: [deathDealer],
          arsenal: [maxTensionShotRed],
          deck: 6,
          deckTop: [top],
          resourcePoints: 1,
          actionPoints: 1,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(maxTensionShotRed, { from: "arsenal" });
      game.closeCombat();
      expect(Bravo.zone("deck").at(-1)).toBe(top.canonicalId);
      game.helpers.expectLog("flesh-and-blood.reveal", { cardName: red ? "Snatch" : "Nimblism" });
      expectFabPlayer(Bravo).toHaveAP(red ? 1 : 0);
      expectFabPlayer(game.as(dash)).toHaveLife(15);
    },
  );
});
