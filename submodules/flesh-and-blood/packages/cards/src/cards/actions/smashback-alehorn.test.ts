import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { kayo } from "../heroes/kayo.ts";
import { smashbackAlehornBlue } from "./smashback-alehorn.ts";

describe("Smashback Alehorn (HVY044)", () => {
  it.each([1, 2])("creates one Agility and one Might for each of %i plays", (copies) => {
    const game = FabTestEngine.start(
      {
        hero: kayo,
        hand: copies === 1 ? [smashbackAlehornBlue] : [smashbackAlehornBlue, smashbackAlehornBlue],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kayo = game.as(kayo);
    for (let i = 1; i <= copies; i++) {
      Kayo.play(smashbackAlehornBlue);
      game.helpers.resolveUntilIdle();
      expectFabPlayer(Kayo).toHaveAP(1);
      expectFabPlayer(Kayo).toHaveResourceCount(0);
      expectFabPlayer(Kayo).toHaveTokenCount("agility", i);
      expectFabPlayer(Kayo).toHaveTokenCount("might", i);
    }
    expectFabPlayer(game.as(dash)).toHaveTokenCount("agility", 0);
    expectFabPlayer(game.as(dash)).toHaveTokenCount("might", 0);
  });

  it("creates neither token before it resolves", () => {
    const game = FabTestEngine.start(
      { hero: kayo, hand: [smashbackAlehornBlue], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kayo = game.as(kayo);
    Kayo.play(smashbackAlehornBlue);
    expectFabPlayer(Kayo).toHaveTokenCount("agility", 0);
    expectFabPlayer(Kayo).toHaveTokenCount("might", 0);
    game.helpers.resolveUntilIdle();
    expectFabCard(Kayo, smashbackAlehornBlue).toBeIn("graveyard");
    expectFabPlayer(Kayo).toHaveTokenCount("agility", 1);
    expectFabPlayer(Kayo).toHaveTokenCount("might", 1);
  });
});
