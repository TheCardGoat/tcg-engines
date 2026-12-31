import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { brainwaveReformer } from "./brainwave-reformer.ts";
import { minGenius } from "../heroes/min-genius.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID } from "../../runtime-registry.ts";
const physical = PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID.get(minGenius.canonicalId)!;
describe("Brainwave Reformer (AMG003) AAA", () => {
  it("destroys the head equipment to change the hero's active face as an instant", () => {
    const game = FabTestEngine.start(
      { hero: physical, hand: [], head: [brainwaveReformer], deck: 6, life: 13, actionPoints: 1 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Min = game.as(physical);
    Min.activate(brainwaveReformer);
    game.untilIdle();
    expectFabCard(Min, brainwaveReformer).toBeIn("graveyard");
    expectFabCard(Min, physical).toHaveName("Min, Mad");
    expectFabPlayer(Min).toHaveLife(13).toHaveAP(1);
  });
  it("puts a negative defense counter on this surviving equipment after defense", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: physical, hand: [], head: [brainwaveReformer], deck: 6, life: 13 },
      FAB_MANUAL_HARNESS,
    );
    const Min = game.as(physical);
    game.as(dash).playAttack(woundingBlowRed);
    Min.defendWith(brainwaveReformer);
    game.closeCombat();
    expectFabCard(Min, brainwaveReformer).toBeIn("head").toHaveDefenseCounters(-1);
    expectFabPlayer(Min).toHaveLife(11);
  });
});
