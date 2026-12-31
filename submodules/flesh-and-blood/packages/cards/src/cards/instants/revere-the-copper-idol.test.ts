import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { revereTheCopperIdolBlue } from "./revere-the-copper-idol.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { zeroToSixtyYellow } from "../actions/zero-to-sixty.ts";
import { hyperDriverRed } from "../actions/hyper-driver.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Revere the Copper Idol (AMG027) AAA", () => {
  it.each([true, false])(
    "shuffles itself into the owner's deck when banished from boosting = %s",
    (boost) => {
      const game = FabTestEngine.start(
        {
          hero: dash,
          hand: [zeroToSixtyRed],
          deck: 6,
          deckTop: [revereTheCopperIdolBlue],
          actionPoints: 1,
        },
        { hero: bravo, life: 20, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Dash = game.as(dash);
      Dash.playAttack(zeroToSixtyRed, { boost });
      game.closeCombat();
      expect(Dash.zone("deck")).toContain(revereTheCopperIdolBlue.canonicalId);
      expectFabPlayer(Dash).toHaveAP(boost ? 1 : 0);
    },
  );
  it("selects different Mechanologist names and leaves other classes banished", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [revereTheCopperIdolBlue],
        banished: [zeroToSixtyRed, zeroToSixtyYellow, hyperDriverRed, snatchRed],
        deck: 6,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.play(revereTheCopperIdolBlue);
    game.untilIdle({ entityTargets: "maximum" });
    expectFabCard(Dash, snatchRed).toBeIn("banished");
    expect(Dash.zone("deck")).toContain(hyperDriverRed.canonicalId);
    expect(Dash.zone("banished")).toHaveLength(2);
    expect(Dash.zone("deck")).toHaveLength(8);
  });
});
