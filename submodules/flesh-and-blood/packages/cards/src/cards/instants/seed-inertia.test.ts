import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { seedInertiaBlue } from "./seed-inertia.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";

describe("Seed Inertia (AMO029) AAA", () => {
  it.each([0, 1])(
    "creates one inertia for each hero, starting with %i on the opponent",
    (prior) => {
      const game = FabTestEngine.start(
        { hero: arakni, hand: [seedInertiaBlue], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], arena: prior ? [fabToken("inertia")] : [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      const Dash = game.as(dash);
      Arakni.play(seedInertiaBlue);
      expectFabPlayer(Dash).toHaveTokenCount("inertia", prior);
      game.untilIdle();
      expectFabPlayer(Arakni).toHaveTokenCount("inertia", 1);
      expectFabPlayer(Dash).toHaveTokenCount("inertia", prior + 1);
      expectFabPlayer(Arakni).toHaveAP(1);
    },
  );
});
