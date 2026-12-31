import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { oneClickPinpointer } from "./one-click-pinpointer.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { whisperShotRed } from "../actions/whisper-shot.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("One-Click Pinpointer (LGS470) AAA", () => {
  it.each([true, false])("charges for a bow tapped before activation = %s", (tapped) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [oneClickPinpointer],
        weapon2: [{ card: oneClickPinpointer, state: { tapped } }],
        hand: [whisperShotRed],
        arsenal: [snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activate(oneClickPinpointer, { index: 0 });
    game.untilIdle({ entityTargets: "maximum" });
    expectFabPlayer(Bravo)
      .toHaveAP(1)
      .toHaveResourceCount(tapped ? 0 : 1);
    expect(Bravo.zone("deck")[0]).toBe(snatchRed.canonicalId);
    expectFabCard(Bravo, whisperShotRed).toBeIn("arsenal").toBeFaceUp();
  });
  it("still clears the arsenal when there is no arrow to load", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [oneClickPinpointer],
        hand: [nimblismBlue],
        arsenal: [snatchRed],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activate(oneClickPinpointer);
    game.untilIdle();
    expect(Bravo.zone("arsenal")).toHaveLength(0);
    expectFabCard(Bravo, nimblismBlue).toBeIn("hand");
    expectFabCard(Bravo, oneClickPinpointer).toBeTapped();
  });
});
