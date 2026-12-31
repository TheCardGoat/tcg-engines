import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { surgicalGloves } from "./surgical-gloves.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Surgical Gloves (AMO005) AAA", () => {
  it.each([true, false])("requires an opposing disease as payment, infected = %s", (infected) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [woundingBlowRed],
        arena: infected ? [fabToken("inertia")] : [],
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        arms: [surgicalGloves],
        arena: [fabToken("frailty")],
        hand: [],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(woundingBlowRed);
    game.toReaction("defender");
    if (infected) Dash.activate(surgicalGloves, { entityTargets: "maximum" });
    else Dash.expectActivationRejected(surgicalGloves);
    game.closeCombat({ ordering: "listed", entityTargets: "maximum" });
    expectFabPlayer(Dash).toHaveTokenCount("frailty", 1);
    expectFabPlayer(Bravo).toHaveTokenCount("inertia", 0);
    expectFabPlayer(Dash).toHaveLife(infected ? 17 : 16);
    expectFabCard(Dash, surgicalGloves).toBeIn("arms");
    Bravo.endTurn();
    game.untilIdle({ ordering: "listed" });
    expectFabCard(Dash, surgicalGloves).toBeIn(infected ? "graveyard" : "arms");
  });
});
