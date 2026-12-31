import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { fai } from "../heroes/fai.ts";
import { dash } from "../heroes/dash.ts";
import { brandWithCinderclawRed } from "./brand-with-cinderclaw.ts";
import { kunaiOfRetribution } from "../weapons/kunai-of-retribution.ts";
import { silverTalonsRed, silverTalonsYellow, silverTalonsBlue } from "./silver-talons.ts";

describe("Silver Talons (CIN019) AAA", () => {
  it.each([
    { attack: silverTalonsRed, finalLife: 12 },
    { attack: silverTalonsYellow, finalLife: 13 },
    { attack: silverTalonsBlue, finalLife: 14 },
  ])(
    "after Brand the dagger deals 1, the target ends on $finalLife and the dagger is destroyed",
    ({ attack, finalLife }) => {
      const game = FabTestEngine.start(
        {
          hero: fai,
          hand: [brandWithCinderclawRed, attack],
          weapon1: [kunaiOfRetribution],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Fai = game.as(fai);

      Fai.attackWith(brandWithCinderclawRed);
      game.advanceCombatTo("resolution");
      Fai.play(attack);
      game.advanceToDecision(Fai, "entity-target");
      Fai.targetRequired(kunaiOfRetribution);
      expectCombat(game).toHaveAttackSupertype("Draconic");
      game.closeCombat({ optionals: "accept" });

      expectFabPlayer(game.as(dash)).toHaveLife(finalLife);
      expectFabCard(Fai, kunaiOfRetribution).toBeIn("graveyard");
    },
  );

  it("boundary: without being Draconic the dagger stays equipped", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [silverTalonsRed],
        weapon1: [kunaiOfRetribution],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);

    Fai.playAttack(silverTalonsRed);
    expectCombat(game).notToHaveAttackSupertype("Draconic");
    expectFabCard(Fai, kunaiOfRetribution).toBeIn("weapon1");
    expectFabPlayer(game.as(dash)).toHaveLife(20);
  });

  it("timing: declining the dagger strike leaves the dagger equipped", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [brandWithCinderclawRed, silverTalonsRed],
        weapon1: [kunaiOfRetribution],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);

    Fai.attackWith(brandWithCinderclawRed);
    game.advanceCombatTo("resolution");
    Fai.play(silverTalonsRed);
    game.advanceToDecision(Fai, "entity-target");
    Fai.targetRequired();
    game.closeCombat({ optionals: "decline" });

    expectFabCard(Fai, kunaiOfRetribution).toBeIn("weapon1");
  });
});
