import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { seedBloodrotBlue } from "./seed-bloodrot.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";

describe("Seed Bloodrot (MPA125) AAA", () => {
  it.each([0, 1])(
    "creates one bloodrot-pox for each hero, starting with %i on the opponent",
    (prior) => {
      const game = FabTestEngine.start(
        { hero: arakni, hand: [seedBloodrotBlue], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], arena: prior ? [fabToken("bloodrot-pox")] : [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      const Dash = game.as(dash);
      Arakni.play(seedBloodrotBlue);
      expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", prior);
      game.untilIdle();
      expectFabPlayer(Arakni).toHaveTokenCount("bloodrot-pox", 1);
      expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", prior + 1);
      expectFabPlayer(Arakni).toHaveAP(1);
    },
  );
});
