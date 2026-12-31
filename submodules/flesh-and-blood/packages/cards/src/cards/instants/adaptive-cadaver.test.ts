import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { adaptiveCadaverBlue } from "./adaptive-cadaver.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { ironrotHelm } from "../equipment/ironrot-helm.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Adaptive Cadaver (LSS033) AAA", () => {
  it.each(["head", "chest", "arms", "legs"] as const)(
    "can equip from hand to an empty %s zone at instant speed",
    (zone) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [adaptiveCadaverBlue], resourcePoints: 3, actionPoints: 0, deck: 6 },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.play(adaptiveCadaverBlue);
      game.advanceToDecision(Bravo, "effect-resolution");
      Bravo.choose("Equip to " + zone);
      game.untilIdle();
      expectFabCard(Bravo, adaptiveCadaverBlue).toBeIn(zone);
      expectFabPlayer(Bravo).toHaveResourceCount(0).toHaveAP(0);
    },
  );
  it("omits occupied seats and cannot replace another equipment", () => {
    const game = FabTestEngine.start(
      { hero: bravo, head: [ironrotHelm], hand: [adaptiveCadaverBlue], resourcePoints: 3, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.play(adaptiveCadaverBlue);
    game.advanceToDecision(Bravo, "effect-resolution");
    expect(() => Bravo.choose("Equip to head")).toThrow();
    Bravo.choose("Equip to arms");
    game.untilIdle();
    expectFabCard(Bravo, ironrotHelm).toBeIn("head");
    expectFabCard(Bravo, adaptiveCadaverBlue).toBeIn("arms");
  });
  it("destroys the equipped card to prevent three damage only", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: bravo, life: 20, hand: [], arms: [adaptiveCadaverBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    game.as(dash).playAttack(woundingBlowRed);
    game.toReaction("defender");
    Bravo.activate(adaptiveCadaverBlue);
    game.closeCombat();
    expectFabPlayer(Bravo).toHaveLife(19);
    expectFabCard(Bravo, adaptiveCadaverBlue).toBeIn("graveyard");
  });
});
