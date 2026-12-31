import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { prolongedIllnessBlue } from "./prolonged-illness.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { emergencyServicesBlue } from "../instants/emergency-services.ts";

describe("Prolonged Illness (MPA032) AAA", () => {
  it.each([true, false])(
    "tracks the first destruction of each name, including before the instant, cast early = %s",
    (early) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [prolongedIllnessBlue, emergencyServicesBlue, emergencyServicesBlue],
          deck: 6,
        },
        {
          hero: dash,
          hand: [],
          arena: [fabToken("inertia"), fabToken("inertia"), fabToken("frailty")],
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      if (early) {
        Bravo.play(prolongedIllnessBlue);
        game.untilIdle();
      }
      Bravo.play(emergencyServicesBlue);
      game.advanceToDecision(Bravo, "entity-target");
      Bravo.targetRequired(Dash.cardsIn("arena", fabToken("inertia"))[0]!);
      game.untilIdle({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveTokenCount("inertia", early ? 2 : 1);
      if (!early) {
        Bravo.play(prolongedIllnessBlue);
        game.untilIdle();
      }
      Bravo.play(emergencyServicesBlue);
      game.advanceToDecision(Bravo, "entity-target");
      Bravo.targetRequired(
        Dash.cardsIn("arena", fabToken("inertia"))[0]!,
        Dash.cardIn("arena", fabToken("frailty")),
      );
      game.untilIdle({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveTokenCount("inertia", early ? 1 : 0);
      expectFabPlayer(Dash).toHaveTokenCount("frailty", 1);
      expectFabPlayer(Bravo).toHaveTokenCount("frailty", 0);
      expectFabPlayer(Bravo).toHaveTokenCount("silver", 6);
    },
  );
  it("restores both names destroyed together to the original hero", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [prolongedIllnessBlue, emergencyServicesBlue], deck: 6 },
      { hero: dash, hand: [], arena: [fabToken("inertia"), fabToken("frailty")], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(prolongedIllnessBlue);
    game.untilIdle();
    Bravo.play(emergencyServicesBlue);
    game.untilIdle({ ordering: "listed", entityTargets: "maximum" });
    expectFabPlayer(Dash).toHaveTokenCount("inertia", 1);
    expectFabPlayer(Dash).toHaveTokenCount("frailty", 1);
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 4);
  });
});
