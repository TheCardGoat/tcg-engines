import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { patronSLockboxValuablesBlue } from "./patron-s-lockbox-valuables.ts";
import { bravo } from "../heroes/bravo.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";
import { professionalRivalryBlue } from "../actions/professional-rivalry.ts";

describe("Patron's Lockbox: Valuables (MPA067) AAA", () => {
  it.each([
    [uzuri, true],
    [dash, false],
  ] as const)("opens only on contract completion, defender = %s", (defender, completed) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [professionalRivalryBlue, patronSLockboxValuablesBlue],
        actionPoints: 1,
        deck: 6,
      },
      { hero: defender, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.play(patronSLockboxValuablesBlue);
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveAP(1);
    expectFabCard(Bravo, patronSLockboxValuablesBlue).toBeIn("arena");
    Bravo.playAttack(professionalRivalryBlue);

    game.closeCombat({ ordering: "listed" });
    expectFabCard(Bravo, patronSLockboxValuablesBlue).toBeIn(completed ? "graveyard" : "arena");
    expectFabPlayer(Bravo).toHaveTokenCount("silver", completed ? 3 : 0);
  });
});
