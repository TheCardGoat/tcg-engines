import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { ragingStreetsYellow } from "./raging-streets.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { ironrotHelm } from "../equipment/ironrot-helm.ts";

describe("Raging Streets (OBK069) AAA", () => {
  it("changes power on an unblocked attack", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [woundingBlowRed, ragingStreetsYellow], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(woundingBlowRed);
    game.toReaction("attacker");
    Bravo.play(ragingStreetsYellow);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(13);
  });
  it.each([
    ["sample1", 16],
    ["sample5", 20],
  ] as const)("picks the attack or the action defender, excluding armor, seed %s", (seed, life) => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [woundingBlowRed, ragingStreetsYellow], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [nimblismBlue], head: [ironrotHelm], life: 20, deck: 6 },
      { ...FAB_MANUAL_HARNESS, seed },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(woundingBlowRed);
    Dash.defendWith(nimblismBlue, ironrotHelm);
    game.toReaction("attacker");
    Bravo.play(ragingStreetsYellow);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(life);
  });
});
