import { describe, expect, it } from "vitest";
import {
  FabTestEngine,
  expectCombat,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { snatchRed } from "./snatch.ts";
import { clashOfMightBlue } from "./clash-of-might.ts";
import { leadWithPowerRed, leadWithPowerYellow, leadWithPowerBlue } from "./lead-with-power.ts";

describe("lead-with-power family AAA", () => {
  it.each([
    { card: leadWithPowerRed, expected: 7 },
    { card: leadWithPowerYellow, expected: 6 },
    { card: leadWithPowerBlue, expected: 5 },
  ])("$card.slug increases a qualifying attack and creates Might", ({ card, expected }) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [card, clashOfMightBlue],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
    );
    const Bravo = game.as(bravo);

    Bravo.play(card);
    game.helpers.resolveUntilIdle();

    expect(Bravo.zone("arena")).toContain("token:might");
    expectFabCard(Bravo, card).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveAP(1);

    Bravo.playAttack(clashOfMightBlue);

    expectCombat(game).toHaveAttackPower(expected);
  });

  it("boundary: a Generic attack does not get +3{p}", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [leadWithPowerRed, snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.play(leadWithPowerRed);
    game.helpers.resolveUntilIdle();
    Bravo.playAttack(snatchRed);

    expectCombat(game).toHaveAttackPower(4);
    expect(Bravo.zone("arena")).toContain("token:might");
    expect(Dash.zone("arena")).not.toContain("token:might");
  });

  it("timing: Might grants +1{p} next turn and the +3{p} latch expires", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [leadWithPowerRed, snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.play(leadWithPowerRed);
    game.helpers.resolveUntilIdle();
    Bravo.endTurn();
    game.helpers.untilIdle();
    expect(Bravo.zone("arena")).toContain("token:might");

    Dash.endTurn();
    game.helpers.untilIdle();
    expect(Bravo.zone("arena")).not.toContain("token:might");

    Bravo.playAttack(snatchRed);

    expectCombat(game).toHaveAttackPower(5);
  });
});
