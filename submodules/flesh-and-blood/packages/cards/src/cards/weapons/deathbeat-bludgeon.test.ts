import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { deathbeatBludgeon } from "./deathbeat-bludgeon.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { beatOfSavageryBlue } from "../actions/beat-of-savagery.ts";
import { beastModeRed } from "../actions/beast-mode.ts";

describe("Deathbeat Bludgeon (MPB006) AAA", () => {
  it.each([true, false])(
    "keeps the discard bonus distinct from the attack cost, discarded %s",
    (paid) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [deathbeatBludgeon],
          hand: [beatOfSavageryBlue, beastModeRed],
          actionPoints: 1,
          resourcePoints: 2,
          deck: 6,
        },
        { hero: dash, life: 20, deck: 6, hand: [] },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      if (paid) {
        Bravo.play(beatOfSavageryBlue, {
          beatChest: true,
          beatChestInstanceId: Bravo.findCardInZone("hand", beastModeRed),
        });
        game.untilIdle();
      }
      Bravo.activateAttack(deathbeatBludgeon);
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(paid ? 15 : 16);
      expectFabCard(Bravo, deathbeatBludgeon).toBeTapped();
      expectFabPlayer(Bravo).toHaveResourceCount(paid ? 4 : 0);
    },
  );
});
