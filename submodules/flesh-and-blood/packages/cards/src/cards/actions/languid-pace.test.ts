import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { languidPaceBlue } from "./languid-pace.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Languid Pace (AMO025) AAA", () => {
  it("gives both heroes Inertia before damage, even on a miss", () => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [languidPaceBlue], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [nimblismBlue, snatchRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    const Dash = game.as(dash);
    Arakni.playAttack(languidPaceBlue);
    expectFabPlayer(Arakni).toHaveTokenCount("inertia", 1);
    Dash.defendWith(nimblismBlue, snatchRed);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(20).toHaveTokenCount("inertia", 1);
  });
  it("creates Inertia when declared as a defense", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: arakni, hand: [languidPaceBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    const Dash = game.as(dash);
    Dash.playAttack(snatchRed);
    expectFabPlayer(Arakni).toHaveTokenCount("inertia", 0);
    Arakni.defendWith(languidPaceBlue);
    game.toReaction("attacker");
    expectFabPlayer(Arakni).toHaveTokenCount("inertia", 1);
    expectFabPlayer(Dash).toHaveTokenCount("inertia", 1);
  });
});
