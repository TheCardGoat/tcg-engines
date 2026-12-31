import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { patronSLockboxSerumsBlue } from "./patron-s-lockbox-serums.ts";
import { bravo } from "../heroes/bravo.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";
import { professionalRivalryBlue } from "../actions/professional-rivalry.ts";

describe("Patron's Lockbox: Serums (MPA066) AAA", () => {
  it.each([
    [uzuri, true],
    [dash, false],
  ] as const)("opens only on contract completion, defender = %s", (defender, completed) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [professionalRivalryBlue, patronSLockboxSerumsBlue],
        actionPoints: 1,
        deck: 6,
      },
      { hero: defender, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.play(patronSLockboxSerumsBlue);
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveAP(1);
    expectFabCard(Bravo, patronSLockboxSerumsBlue).toBeIn("arena");
    Bravo.playAttack(professionalRivalryBlue);

    game.closeCombat({ ordering: "listed" });
    expectFabCard(Bravo, patronSLockboxSerumsBlue).toBeIn(completed ? "graveyard" : "arena");
    expectFabPlayer(Bravo).toHaveAP(completed ? 1 : 0);
  });
});
