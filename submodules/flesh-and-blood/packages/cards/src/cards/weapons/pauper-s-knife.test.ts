import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { pauperSKnife } from "./pauper-s-knife.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";

describe("Pauper's Knife (OBK097) AAA", () => {
  it("pays two resources and taps for a one-power attack with go again", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [pauperSKnife],
        hand: [],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activateAttack(pauperSKnife);
    game.closeCombat();
    expectFabCard(Bravo, pauperSKnife).toBeTapped();
    expectFabPlayer(Bravo).toHaveResourceCount(2);
    expectFabPlayer(Bravo).toHaveAP(1);
    expectFabPlayer(game.as(dash)).toHaveLife(19);
    Bravo.expectActivationRejected(pauperSKnife);
  });
  it("needs both resources", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [pauperSKnife],
        hand: [],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(bravo).expectActivationRejected(pauperSKnife);
  });
});
