import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { quickdigitAssemblers } from "./quickdigit-assemblers.ts";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { convectionAmplifierRed } from "../actions/convection-amplifier.ts";
import { hyperDriverRed } from "../actions/hyper-driver.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Quickdigit Assemblers (AMG005) AAA", () => {
  it.each([
    [convectionAmplifierRed, "accept", true],
    [convectionAmplifierRed, "decline", false],
    [hyperDriverRed, "accept", false],
    [snatchRed, "accept", false],
  ] as const)("may deploy only a zero-cost item %s / %s", (card, optionals, placed) => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: dash, life: 20, hand: [card], arms: [quickdigitAssemblers], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    game.as(bravo).playAttack(woundingBlowRed);
    Dash.defendWith(quickdigitAssemblers);
    game.closeCombat({ optionals, entityTargets: "maximum", ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(placed ? 18 : 17);
    expectFabCard(Dash, card).toBeIn(placed ? "arena" : "hand");
    expectFabCard(Dash, quickdigitAssemblers).toBeIn("graveyard");
  });
});
