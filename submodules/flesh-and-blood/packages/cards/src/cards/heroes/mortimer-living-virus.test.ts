import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { mortimerLivingVirus } from "./mortimer-living-virus.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";

describe("Mortimer, Living Virus (OBK001) AAA", () => {
  it("chooses one of two diseases and copies it without transferring the original", () => {
    const game = FabTestEngine.start(
      {
        hero: mortimerLivingVirus,
        hand: [],
        arena: [fabToken("inertia"), fabToken("frailty"), silver],
        resourcePoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Doc = game.as(mortimerLivingVirus);
    const Dash = game.as(dash);
    Doc.activate(mortimerLivingVirus);
    game.advanceToDecision(Doc, "entity-target");
    Doc.targetRequired(Doc.cardIn("arena", fabToken("frailty")));
    game.untilIdle();
    expectFabPlayer(Doc).toHaveTokenCount("frailty", 1);
    expectFabPlayer(Dash).toHaveTokenCount("frailty", 1);
    expectFabPlayer(Dash).toHaveTokenCount("inertia", 0);
    expectFabPlayer(Doc).toHaveResourceCount(1);
    expectFabCard(Doc, mortimerLivingVirus).toBeTapped();
    Doc.expectActivationRejected(mortimerLivingVirus);
  });
  it("cannot be activated on an opponent's turn", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      {
        hero: mortimerLivingVirus,
        hand: [],
        arena: [fabToken("inertia")],
        resourcePoints: 2,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    game.as(dash).pass();
    game.as(mortimerLivingVirus).expectActivationRejected(mortimerLivingVirus);
  });
  it("can resolve with no disease token to copy", () => {
    const game = FabTestEngine.start(
      { hero: mortimerLivingVirus, hand: [], arena: [silver], resourcePoints: 2, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Doc = game.as(mortimerLivingVirus);
    Doc.activate(mortimerLivingVirus);
    game.untilIdle();
    expectFabPlayer(Doc).toHaveResourceCount(1);
    expectFabPlayer(game.as(dash)).toHaveTokenCount("silver", 0);
  });
});
