import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { tourneyPoleyns } from "./tourney-poleyns.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { cintariSaber } from "../weapons/cintari-saber.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Tourney Poleyns (SPW008) AAA", () => {
  it("gives the targeted attacking sword go again", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [cintariSaber],
        legs: [tourneyPoleyns],
        hand: [],
        actionPoints: 1,
        resourcePoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activateAttack(cintariSaber);
    game.toReaction("attacker");
    expectCombat(game).notToHaveKeyword("go-again");
    Bravo.activate(tourneyPoleyns);
    game.passBoth();
    expectCombat(game).toHaveKeyword("go-again");
    game.closeCombat();
    expectFabPlayer(Bravo).toHaveAP(1);
    expectFabCard(Bravo, tourneyPoleyns).toBeIn("graveyard");
  });
  it("cannot target a weapon that is not attacking", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [cintariSaber],
        legs: [tourneyPoleyns],
        hand: [woundingBlowRed],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(woundingBlowRed);
    game.toReaction("attacker");
    Bravo.expectActivationRejected(tourneyPoleyns);
    expectFabCard(Bravo, tourneyPoleyns).toBeIn("legs");
    expectCombat(game).notToHaveKeyword("go-again");
  });
});
