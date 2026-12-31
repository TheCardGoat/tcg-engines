import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "./nimblism.ts";
import { upliftingPerformanceBlue } from "./uplifting-performance.ts";

describe("Uplifting Performance (APS020) AAA", () => {
  it.each([
    { confidence: 1, toughness: 0 },
    { confidence: 0, toughness: 1 },
    { confidence: 1, toughness: 1 },
  ])(
    "gets +1 once, then creates both tokens ($confidence Confidence, $toughness Toughness)",
    ({ confidence, toughness }) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [upliftingPerformanceBlue],
          arena: [
            ...(confidence ? [fabToken("confidence")] : []),
            ...(toughness ? [fabToken("toughness")] : []),
          ],
          resourcePoints: 3,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);

      Bravo.playAttack(upliftingPerformanceBlue);
      expectCombat(game).toHaveAttackPower(6);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(game.as(dash)).toHaveLife(14);
      expectFabPlayer(Bravo).toHaveTokenCount("confidence", confidence + 1);
      expectFabPlayer(Bravo).toHaveTokenCount("toughness", toughness + 1);
    },
  );

  it("boundary: without Confidence or Toughness this stays printed 5{p}", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [upliftingPerformanceBlue],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(bravo).playAttack(upliftingPerformanceBlue);
    expectCombat(game).toHaveAttackPower(5);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(game.as(bravo)).toHaveTokenCount("confidence", 1);
    expectFabPlayer(game.as(bravo)).toHaveTokenCount("toughness", 1);
  });

  it("timing: a miss creates no Confidence or Toughness", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [upliftingPerformanceBlue],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [nimblismBlue, nimblismBlue, nimblismBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.playAttack(upliftingPerformanceBlue);
    Dash.defendWith(nimblismBlue, nimblismBlue, nimblismBlue);
    game.closeCombat();

    expectFabPlayer(Dash).toHaveLife(20);
    expectFabPlayer(Bravo).toHaveTokenCount("confidence", 0);
    expectFabPlayer(Bravo).toHaveTokenCount("toughness", 0);
  });
});
