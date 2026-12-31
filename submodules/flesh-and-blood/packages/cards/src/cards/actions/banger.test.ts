import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { bangerBlue } from "./banger.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Banger! (MPA141) AAA", () => {
  it.each([false, true])("adds exactly six power when defended, defended = %s", (defended) => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [bangerBlue], actionPoints: 1, resourcePoints: 2, deck: 6 },
      { hero: dash, hand: [nimblismBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(bangerBlue);
    expectCombat(game).toHaveAttackPower(1);
    if (defended) game.as(dash).defendWith(nimblismBlue);
    game.toReaction("attacker");
    expectCombat(game).toHaveAttackPower(defended ? 7 : 1);
  });
  it("uses the hand instant without paying the attack cost", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [bangerBlue], actionPoints: 1, resourcePoints: 0, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activate(bangerBlue);
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 1).toHaveAP(1);
    expectFabCard(Bravo, bangerBlue).toBeIn("graveyard");
  });
});
