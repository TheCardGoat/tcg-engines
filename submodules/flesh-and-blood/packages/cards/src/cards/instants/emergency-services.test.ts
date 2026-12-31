import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { emergencyServicesBlue } from "./emergency-services.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";

describe("Emergency Services (MPA069) AAA", () => {
  it.each([0, 1, 2])(
    "cures exactly %i selected diseases with different names and pays twice that much Silver",
    (count) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [emergencyServicesBlue], arena: [fabToken("inertia")], deck: 6 },
        {
          hero: dash,
          hand: [],
          arena: [fabToken("inertia"), fabToken("inertia"), fabToken("frailty"), silver],
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.play(emergencyServicesBlue);
      game.advanceToDecision(Bravo, "entity-target");
      if (count === 0) Bravo.target();
      else if (count === 1) Bravo.targetRequired(Dash.cardIn("arena", fabToken("frailty")));
      else
        Bravo.targetRequired(
          Dash.cardIn("arena", fabToken("frailty")),
          Dash.cardsIn("arena", fabToken("inertia"))[0]!,
        );
      game.untilIdle({ ordering: "listed" });
      expectFabPlayer(Bravo).toHaveTokenCount("silver", count * 2);
      expectFabPlayer(Bravo).toHaveTokenCount("inertia", 1);
      expectFabPlayer(Dash).toHaveTokenCount("inertia", count === 2 ? 1 : 2);
      expectFabPlayer(Dash).toHaveTokenCount("frailty", count === 0 ? 1 : 0);
      expectFabPlayer(Dash).toHaveTokenCount("silver", 1);
    },
  );
  it("rejects curing two copies with the same name", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [emergencyServicesBlue], deck: 6 },
      { hero: dash, arena: [fabToken("inertia"), fabToken("inertia")], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(emergencyServicesBlue);
    game.advanceToDecision(Bravo, "entity-target");
    expect(() => Bravo.targetRequired(...Dash.cardsIn("arena", fabToken("inertia")))).toThrow(
      /different names/,
    );
    expectFabPlayer(Dash).toHaveTokenCount("inertia", 2);
  });
});
