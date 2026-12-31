import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { ironrotPlate } from "../equipment/ironrot-plate.ts";
import { genesisYellow } from "../instants/genesis.ts";
import { thumpBlue } from "./thump.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { might } from "../tokens/might.ts";
import { nimblismBlue, nimblismYellow } from "./nimblism.ts";
import { smallProblemYellow } from "./small-problem.ts";

describe("Small Problem (SUP193) AAA", () => {
  it.each([
    { boost: true, defend: false, damage: 5 },
    { boost: true, defend: true, damage: 4 },
    { boost: false, defend: false, damage: 3 },
  ])(
    "crush destroys an aura only at four or more damage ($damage dealt)",
    ({ boost, defend, damage }) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [smallProblemYellow, nimblismBlue], actionPoints: 1, deck: 6 },
        { hero: dash, arena: [might], chest: [ironrotPlate], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      if (boost) {
        Bravo.must.play(nimblismBlue);
        game.untilIdle();
      }
      Bravo.playAttack(smallProblemYellow);
      expectCombat(game).toHaveAttackPower(boost ? 5 : 3);
      if (defend) {
        game.advanceCombatTo("defend");
        Dash.defendWith(ironrotPlate);
      }
      game.closeCombat();
      expectFabPlayer(Dash).toHaveLife(20 - damage);
      expectFabPlayer(Dash).toHaveTokenCount("might", damage >= 4 ? 0 : 1);
    },
  );

  it.each([
    { block: nimblismBlue, damage: 4, destination: "graveyard" },
    { block: thumpBlue, damage: 3, destination: "arena" },
  ] as const)(
    "checks whether the defending hero loses an aura after $damage damage",
    ({ block, damage, destination }) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [nimblismYellow, smallProblemYellow], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [block], arena: [genesisYellow], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);

      Bravo.play(nimblismYellow);
      game.passBoth();
      Bravo.playAttack(smallProblemYellow);
      expectCombat(game).toHaveAttackPower(6);
      Dash.defendWith(block);
      game.closeCombat();

      expectFabPlayer(Dash).toHaveLife(20 - damage);
      expectFabCard(Dash, genesisYellow).toBeIn(destination);
    },
  );
});
