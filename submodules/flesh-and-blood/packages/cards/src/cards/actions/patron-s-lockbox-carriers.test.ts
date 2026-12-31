import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { patronSLockboxCarriersBlue } from "./patron-s-lockbox-carriers.ts";
import { bravo } from "../heroes/bravo.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";
import { professionalRivalryBlue } from "../actions/professional-rivalry.ts";

describe("Patron's Lockbox: Carriers (MPA065) AAA", () => {
  it.each([
    [uzuri, true],
    [dash, false],
  ] as const)("opens only on contract completion, defender = %s", (defender, completed) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [professionalRivalryBlue, patronSLockboxCarriersBlue],
        actionPoints: 1,
        deck: 6,
      },
      { hero: defender, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.play(patronSLockboxCarriersBlue);
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveAP(1);
    expectFabCard(Bravo, patronSLockboxCarriersBlue).toBeIn("arena");
    Bravo.playAttack(professionalRivalryBlue);
    if (completed) {
      game.advanceToDecision(Bravo, "ordering");
      Bravo.chooseListedOrder();
      game.advanceToDecision(Bravo, "effect-resolution");
      Bravo.choose("inertia");
    }
    game.closeCombat({ ordering: "listed" });
    expectFabCard(Bravo, patronSLockboxCarriersBlue).toBeIn(completed ? "graveyard" : "arena");
    expectFabPlayer(game.as(defender)).toHaveTokenCount("inertia", completed ? 1 : 0);
  });
});
