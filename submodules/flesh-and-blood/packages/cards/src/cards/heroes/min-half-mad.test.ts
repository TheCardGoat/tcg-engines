import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { minHalfMad } from "./min-half-mad.ts";
import { minHalfGenius } from "../heroes/min-half-genius.ts";
import { dash } from "../heroes/dash.ts";
import { madnessSpiralBlue } from "../actions/madness-spiral.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { brainwaveReformer } from "../equipment/brainwave-reformer.ts";
import { PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID } from "../../runtime-registry.ts";
const physical = PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID.get(minHalfGenius.canonicalId)!;
describe("Min, Half-Mad (OBK007) AAA", () => {
  it("removes both class and talent types from cards Min owns", () => {
    const game = FabTestEngine.start(
      { hero: minHalfMad, hand: [madnessSpiralBlue], deck: 6 },
      { hero: dash, hand: [madnessSpiralBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    expectFabCard(game.as(minHalfMad), madnessSpiralBlue)
      .notToHaveSupertype("Mechanologist")
      .notToHaveSupertype("Chaos");
    expectFabCard(game.as(dash), madnessSpiralBlue)
      .toHaveSupertype("Mechanologist")
      .toHaveSupertype("Chaos");
  });
  it("removes Mechanologist in the deck, so boosting no longer refunds an action", () => {
    const game = FabTestEngine.start(
      {
        hero: physical,
        hand: [zeroToSixtyRed],
        head: [brainwaveReformer],
        deck: 6,
        deckTop: [zeroToSixtyRed],
        actionPoints: 1,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Min = game.as(physical);
    Min.activate(brainwaveReformer);
    game.untilIdle();
    expectFabCard(Min, physical).toHaveName("Min, Half-Mad");
    Min.playAttack(zeroToSixtyRed, { boost: true });
    game.closeCombat();
    expectFabPlayer(Min).toHaveAP(0);
  });
});
