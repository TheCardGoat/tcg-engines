import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { fundedResearchBlue } from "./funded-research.ts";
import { bravo } from "../heroes/bravo.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";
import { professionalRivalryBlue } from "../actions/professional-rivalry.ts";

describe("Funded Research (MPA068) AAA", () => {
  it.each([
    [uzuri, 1],
    [dash, 0],
  ] as const)("checks if a contract completed this turn", (defender, count) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [professionalRivalryBlue, fundedResearchBlue],
        actionPoints: 2,
        deck: 6,
      },
      { hero: defender, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(professionalRivalryBlue);
    game.closeCombat();
    Bravo.play(fundedResearchBlue);
    game.untilIdle();
    const target = game.as(defender);
    expectFabPlayer(target)
      .toHaveTokenCount("frailty", count)
      .toHaveTokenCount("inertia", count)
      .toHaveTokenCount("bloodrot-pox", count);
    expectFabPlayer(Bravo).toHaveTokenCount("silver", count);
  });
});
