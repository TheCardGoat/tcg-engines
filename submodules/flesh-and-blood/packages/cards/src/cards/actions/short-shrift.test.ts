import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { ironrotPlate } from "../equipment/ironrot-plate.ts";
import { thumpBlue } from "./thump.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "./snatch.ts";
import { nimblismBlue, nimblismYellow } from "./nimblism.ts";
import { shortShriftYellow } from "./short-shrift.ts";

describe("Short Shrift (SUP192) AAA", () => {
  it.each([
    { boost: true, defend: false, damage: 5 },
    { boost: true, defend: true, damage: 4 },
    { boost: false, defend: false, damage: 3 },
  ])(
    "crush discards a card only at four or more damage ($damage dealt)",
    ({ boost, defend, damage }) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [shortShriftYellow, nimblismBlue], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [snatchRed], chest: [ironrotPlate], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      if (boost) {
        Bravo.must.play(nimblismBlue);
        game.untilIdle();
      }
      Bravo.playAttack(shortShriftYellow);
      expectCombat(game).toHaveAttackPower(boost ? 5 : 3);
      if (defend) {
        game.advanceCombatTo("defend");
        Dash.defendWith(ironrotPlate);
      }
      game.closeCombat();
      expectFabPlayer(Dash).toHaveLife(20 - damage);
      expectFabCard(Dash, snatchRed).toBeIn(damage >= 4 ? "graveyard" : "hand");
    },
  );

  it.each([
    { block: nimblismBlue, damage: 4, destination: "graveyard" },
    { block: thumpBlue, damage: 3, destination: "hand" },
  ] as const)(
    "checks whether the defending hero discards after $damage damage",
    ({ block, damage, destination }) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [nimblismYellow, shortShriftYellow], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [block, snatchRed], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);

      Bravo.play(nimblismYellow);
      game.passBoth();
      Bravo.playAttack(shortShriftYellow);
      expectCombat(game).toHaveAttackPower(6);
      Dash.defendWith(block);
      game.closeCombat();

      expectFabPlayer(Dash).toHaveLife(20 - damage);
      expectFabCard(Dash, snatchRed).toBeIn(destination);
    },
  );
});
