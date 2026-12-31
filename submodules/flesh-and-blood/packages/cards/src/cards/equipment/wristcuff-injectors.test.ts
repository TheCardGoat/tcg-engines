import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { wristcuffInjectors } from "./wristcuff-injectors.ts";
import { arakni } from "../heroes/arakni.ts";
import { drMortimer } from "../heroes/dr-mortimer.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Wristcuff Injectors (MPA015) AAA", () => {
  it("Mortimer spends the equipment and chooses the disease on the next Assassin hit", () => {
    const game = FabTestEngine.start(
      { hero: drMortimer, arms: [wristcuffInjectors], hand: [prowlRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Doc = game.as(drMortimer);
    const Dash = game.as(dash);
    Doc.activate(wristcuffInjectors);
    game.untilIdle();
    expectFabCard(Doc, wristcuffInjectors).toBeIn("graveyard");
    expectFabPlayer(Doc).toHaveAP(1);
    Doc.playAttack(prowlRed);
    game.advanceToDecision(Doc, "effect-resolution");
    Doc.choose("bloodrot-pox");
    game.closeCombat();
    expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", 1);
  });
  it("another Assassin cannot use the injectors", () => {
    const game = FabTestEngine.start(
      { hero: arakni, arms: [wristcuffInjectors], hand: [prowlRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(arakni).expectActivationRejected(wristcuffInjectors);
    expectFabCard(game.as(arakni), wristcuffInjectors).toBeIn("arms");
  });
});
