import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { seedFrailtyBlue } from "./seed-frailty.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";

describe("Seed Frailty (MPA126) AAA", () => {
  it.each([0, 1])(
    "creates one frailty for each hero, starting with %i on the opponent",
    (prior) => {
      const game = FabTestEngine.start(
        { hero: arakni, hand: [seedFrailtyBlue], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], arena: prior ? [fabToken("frailty")] : [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      const Dash = game.as(dash);
      Arakni.play(seedFrailtyBlue);
      expectFabPlayer(Dash).toHaveTokenCount("frailty", prior);
      game.untilIdle();
      expectFabPlayer(Arakni).toHaveTokenCount("frailty", 1);
      expectFabPlayer(Dash).toHaveTokenCount("frailty", prior + 1);
      expectFabPlayer(Arakni).toHaveAP(1);
    },
  );
});
