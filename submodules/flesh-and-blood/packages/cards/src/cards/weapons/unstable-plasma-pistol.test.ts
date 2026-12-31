import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { unstablePlasmaPistol } from "./unstable-plasma-pistol.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { madnessSpiralBlue } from "../actions/madness-spiral.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Unstable Plasma Pistol (AMG002) AAA", () => {
  it.each([
    [zeroToSixtyRed, 2],
    [madnessSpiralBlue, 4],
  ] as const)("requires a boost that banished an opponent's card, top card = %s", (top, power) => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        weapon1: [unstablePlasmaPistol],
        hand: [zeroToSixtyRed],
        deck: 6,
        deckTop: [top],
        actionPoints: 1,
        resourcePoints: 2,
      },
      { hero: bravo, life: 20, hand: [], deck: 6, deckTop: [snatchRed] },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.playAttack(zeroToSixtyRed, { boost: true });
    game.closeCombat();
    Dash.activateAttack(unstablePlasmaPistol);
    game.closeCombat();
    expectFabPlayer(game.as(bravo)).toHaveLife(16 - power);
    expectFabPlayer(Dash).toHaveAP(0).toHaveResourceCount(0);
  });
});
