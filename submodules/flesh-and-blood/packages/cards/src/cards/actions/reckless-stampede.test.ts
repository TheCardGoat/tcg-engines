import { describe, it, expect } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { rhinar } from "../heroes/rhinar.ts";
import { brutalAssaultBlue } from "./brutal-assault.ts";
import { snatchRed } from "./snatch.ts";
import { wreckerRompBlue } from "./wrecker-romp.ts";
import { recklessStampedeRed } from "./reckless-stampede.ts";

describe("Reckless Stampede (SUP127) AAA", () => {
  it("gives two clash prizes for two defenders, in addition to the unblocked damage", () => {
    const game = FabTestEngine.start(
      {
        hero: rhinar,
        hand: [recklessStampedeRed],
        deck: [wreckerRompBlue],
        resourcePoints: 2,
        actionPoints: 1,
      },
      { hero: dash, hand: [brutalAssaultBlue, brutalAssaultBlue], deck: [snatchRed] },
      FAB_MANUAL_HARNESS,
    );
    game.as(rhinar).playAttack(recklessStampedeRed);
    game.as(dash).defendWith([brutalAssaultBlue, brutalAssaultBlue]);
    game.untilIdle({ optionals: "decline", ordering: "listed" });
    expectFabPlayer(game.as(dash)).toHaveLife(17);
  });

  it.each([
    {
      attacker: snatchRed,
      defender: wreckerRompBlue,
      attackBottom: true,
      defendBottom: false,
      attackerLife: 19,
      defenderLife: 16,
    },
    {
      attacker: wreckerRompBlue,
      defender: snatchRed,
      attackBottom: false,
      defendBottom: true,
      attackerLife: 20,
      defenderLife: 15,
    },
    {
      attacker: snatchRed,
      defender: snatchRed,
      attackBottom: true,
      defendBottom: true,
      attackerLife: 20,
      defenderLife: 16,
    },
  ])(
    "lets each hero bottom only their own reveal ($attackBottom, $defendBottom), including ties",
    ({ attacker, defender, attackBottom, defendBottom, attackerLife, defenderLife }) => {
      const game = FabTestEngine.start(
        {
          hero: rhinar,
          hand: [recklessStampedeRed],
          deck: [brutalAssaultBlue, attacker],
          resourcePoints: 2,
          actionPoints: 1,
          life: 20,
        },
        { hero: dash, hand: [brutalAssaultBlue], deck: [brutalAssaultBlue, defender], life: 20 },
        FAB_MANUAL_HARNESS,
      );
      const Rhinar = game.as(rhinar);
      const Dash = game.as(dash);
      Rhinar.playAttack(recklessStampedeRed);
      Dash.defendWith(brutalAssaultBlue);
      game.advanceToDecision(Rhinar, "boolean");
      Rhinar.chooseBoolean(attackBottom);
      game.advanceToDecision(Dash, "boolean");
      Dash.chooseBoolean(defendBottom);
      game.closeCombat();
      expect(Rhinar.zone("deck")[0]).toBe(
        (attackBottom ? attacker : brutalAssaultBlue).canonicalId,
      );
      expect(Dash.zone("deck")[0]).toBe((defendBottom ? defender : brutalAssaultBlue).canonicalId);
      expectFabPlayer(Rhinar).toHaveLife(attackerLife);
      expectFabPlayer(Dash).toHaveLife(defenderLife);
    },
  );

  it("happy: a defending card clashes and the winner deals 1 damage", () => {
    const game = FabTestEngine.start(
      {
        hero: rhinar,
        hand: [recklessStampedeRed],
        // Last element is deck-top: power 6 beats the defender's 0-power reveal.
        deck: [snatchRed, wreckerRompBlue],
        resourcePoints: 2,
        actionPoints: 1,
      },
      {
        hero: dash,
        hand: [brutalAssaultBlue],
        life: 20,
        deck: [brutalAssaultBlue, snatchRed],
      },
      FAB_MANUAL_HARNESS,
    );
    const Rhinar = game.as(rhinar);
    const Dash = game.as(dash);

    Rhinar.attackWith(recklessStampedeRed);
    game.advanceCombatTo("defend");
    Dash.defendWith(brutalAssaultBlue);
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    // 7 attack − 3 defense = 4 combat, plus 1 clash damage.
    expectFabPlayer(Dash).toHaveLife(15);
  });

  it("boundary: with no defending card there is no clash damage", () => {
    const game = FabTestEngine.start(
      {
        hero: rhinar,
        hand: [recklessStampedeRed],
        deck: [wreckerRompBlue],
        resourcePoints: 2,
        actionPoints: 1,
      },
      { hero: dash, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(rhinar).attackWith(recklessStampedeRed);
    game.helpers.resolveRestOfCombat();
    // Undefended 7 damage, no extra clash damage.
    expectFabPlayer(game.as(dash)).toHaveLife(13);
  });
});
