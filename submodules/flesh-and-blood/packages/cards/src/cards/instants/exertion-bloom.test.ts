import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { exertionBloomYellow } from "./exertion-bloom.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";

describe("Exertion Bloom (OBK066) AAA", () => {
  it("costs zero on the controller’s turn and creates one Exertion on each side", () => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [exertionBloomYellow], resourcePoints: 0, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    Arakni.play(exertionBloomYellow);
    game.untilIdle();
    expectFabPlayer(Arakni).toHaveTokenCount("exertion", 1).toHaveResourceCount(0);
    expectFabPlayer(game.as(dash)).toHaveTokenCount("exertion", 1);
  });
  it("uses three resources in the opponent's action phase", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      { hero: arakni, hand: [exertionBloomYellow], resourcePoints: 3, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    game.as(dash).pass();
    Arakni.play(exertionBloomYellow);
    game.untilIdle();
    expectFabPlayer(Arakni).toHaveTokenCount("exertion", 1).toHaveResourceCount(0);
  });
});
