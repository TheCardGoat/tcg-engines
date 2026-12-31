import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { lungingPressBlue } from "../attack-reactions/lunging-press.ts";
import { rhinar } from "../heroes/rhinar.ts";
import { thumpYellow } from "./thump.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { brutalAssaultYellow } from "./brutal-assault.ts";
import { comeToFightBlue } from "./come-to-fight.ts";
import { dragDownBlue } from "../defense-reactions/drag-down.ts";
import { snatchRed } from "./snatch.ts";
import { walkInMyShoesYellow } from "./walk-in-my-shoes.ts";

describe("Walk in My Shoes (PEN298) AAA", () => {
  it("crush halves the opponent's attack values rounded up through their next turn", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [comeToFightBlue, walkInMyShoesYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [snatchRed, brutalAssaultYellow], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(comeToFightBlue);
    game.untilIdle();
    Bravo.playAttack(walkInMyShoesYellow);

    // Base 3 plus 1 from Come to Fight and 1 for being above base.
    expectCombat(game).toHaveAttackPower(5);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(15);
    expectFabCard(Dash, brutalAssaultYellow).toHavePower(3).toHaveDefense(2);

    Bravo.endTurn();
    game.untilIdle();
    Dash.playAttack(snatchRed);
    expectCombat(game).toHaveAttackPower(2);
    game.closeCombat();
    Dash.endTurn();
    game.untilIdle();
    expectFabCard(Dash, brutalAssaultYellow).toHavePower(5).toHaveDefense(3);
  });

  it("loses its extra power if a defense reaction cancels the bonus", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [comeToFightBlue, walkInMyShoesYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [dragDownBlue, snatchRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(comeToFightBlue);
    game.untilIdle();
    Bravo.playAttack(walkInMyShoesYellow);
    expectCombat(game).toHaveAttackPower(5);
    game.toReaction("defender");
    Dash.must.playReaction(dragDownBlue);
    game.closeCombat();

    expectFabPlayer(Dash).toHaveLife(17);
    expectFabCard(Dash, snatchRed).toHavePower(4).toHaveDefense(2);
  });

  it("three damage leaves the opponent's attack cards unchanged", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [walkInMyShoesYellow], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [snatchRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    game.as(bravo).playAttack(walkInMyShoesYellow);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(17);
    expectFabCard(Dash, snatchRed).toBeIn("hand").toHavePower(4).toHaveDefense(2);
  });

  function scenario() {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [walkInMyShoesYellow, lungingPressBlue], actionPoints: 1, deck: 8 },
      { hero: rhinar, hand: [thumpYellow], life: 20, deck: 8 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Rhinar = game.as(rhinar);
    Bravo.playAttack(walkInMyShoesYellow);
    expectCombat(game).toHaveAttackPower(3);
    return { game, Bravo, Rhinar };
  }

  it("adds one more power during reactions and halves both odd values on Crush", () => {
    const { game, Bravo, Rhinar } = scenario();
    game.advanceCombatTo("reaction");
    Bravo.must.playReaction(lungingPressBlue);
    game.passBoth();
    expectCombat(game).toHaveAttackPower(5);
    game.closeCombat();

    expectFabPlayer(Rhinar).toHaveLife(15);
    expectFabCard(Rhinar, thumpYellow).toBeIn("hand").toHavePower(3).toHaveDefense(2);
  });

  it("does not change power or defense below four damage", () => {
    const { game, Rhinar } = scenario();
    game.closeCombat();

    expectFabPlayer(Rhinar).toHaveLife(17);
    expectFabCard(Rhinar, thumpYellow).toBeIn("hand").toHavePower(5).toHaveDefense(3);
  });

  it("keeps the reductions through the opponent's next turn only", () => {
    const { game, Bravo, Rhinar } = scenario();
    game.advanceCombatTo("reaction");
    Bravo.must.playReaction(lungingPressBlue);
    game.closeCombat();
    Bravo.endTurn();
    game.untilIdle();
    expectFabCard(Rhinar, thumpYellow).toHavePower(3).toHaveDefense(2);

    Rhinar.endTurn();
    game.untilIdle();
    expectFabCard(Rhinar, thumpYellow).toHavePower(5).toHaveDefense(3);
  });
});
