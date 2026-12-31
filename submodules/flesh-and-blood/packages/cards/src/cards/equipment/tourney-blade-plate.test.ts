import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { tourneyBladePlate } from "./tourney-blade-plate.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { spiderSBite } from "../weapons/spider-s-bite.ts";
import { nerveScalpel } from "../weapons/nerve-scalpel.ts";
import { brutalAssaultRed } from "../actions/brutal-assault.ts";

describe("Tourney Blade Plate (SPW006) AAA", () => {
  it("destroys the plate and discounts both weapon attacks this turn", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [spiderSBite],
        weapon2: [nerveScalpel],
        chest: [tourneyBladePlate],
        hand: [],
        actionPoints: 1,
        resourcePoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activate(tourneyBladePlate);
    game.untilIdle();
    expectFabCard(Bravo, tourneyBladePlate).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveAP(1);
    Bravo.activateAttack(spiderSBite);
    expectFabPlayer(Bravo).toHaveResourceCount(1);
    game.closeCombat();
    Bravo.activateAttack(nerveScalpel);
    expectFabPlayer(Bravo).toHaveResourceCount(0);
    game.closeCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(18);
  });
  it("does not discount an attack action card", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        chest: [tourneyBladePlate],
        hand: [brutalAssaultRed],
        actionPoints: 1,
        resourcePoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activate(tourneyBladePlate);
    game.untilIdle();
    Bravo.playAttack(brutalAssaultRed);
    expectFabPlayer(Bravo).toHaveResourceCount(0);
  });
});
