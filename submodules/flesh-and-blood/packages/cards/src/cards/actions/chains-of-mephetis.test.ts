import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { tomeOfFyendalYellow } from "./tome-of-fyendal.ts";
import { nimblismBlue } from "./nimblism.ts";
import { headJabRed } from "./head-jab.ts";
import { highOctaneRed } from "./high-octane.ts";
import { snatchRed } from "./snatch.ts";
import { chainsOfMephetisBlue } from "./chains-of-mephetis.ts";

describe("Chains of Mephetis (DTD170) AAA", () => {
  it("happy: playing this from banished enters the arena with a doom counter", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [],
        banished: [chainsOfMephetisBlue],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(chainsOfMephetisBlue, { from: "banished" });
    game.untilIdle();

    expectFabCard(Bravo, chainsOfMephetisBlue).toBeIn("arena").toHaveCounters(1, "doom");
    Bravo.endTurn();
    game.as(dash).endTurn();
    game.helpers.resolveUntilIdle({ optionalBoolean: true });
    expectFabCard(Bravo, chainsOfMephetisBlue).toBeIn("arena").toHaveCounters(0, "doom");
  });

  it.each([true, false])(
    "replaces an action phase draw and lets the drawing hero play that card this turn (own=$0)",
    (own) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          arena: own ? [chainsOfMephetisBlue] : [],
          hand: [highOctaneRed],
          deckTop: [snatchRed],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, arena: own ? [] : [chainsOfMephetisBlue], hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.play(highOctaneRed);
      game.helpers.resolveUntilIdle({ optionalBoolean: false });
      expectFabPlayer(Bravo).toHaveHandCount(0);
      expectFabCard(Bravo, snatchRed).toBeIn("banished");
      Bravo.playAttack(snatchRed, { from: "banished" });
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(game.as(dash)).toHaveLife(16);
    },
  );

  it("a draw of two grants two independent permissions and leaves earlier banished cards alone", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [chainsOfMephetisBlue],
        banished: [headJabRed],
        hand: [tomeOfFyendalYellow],
        deckTop: [snatchRed, nimblismBlue],
        resourcePoints: 1,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.play(tomeOfFyendalYellow);
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Bravo).toHaveHandCount(0);
    expectFabCard(Bravo, snatchRed).toBeIn("banished");
    expectFabCard(Bravo, nimblismBlue).toBeIn("banished");
    expect(() => Bravo.playAttack(headJabRed, { from: "banished" })).toThrow(
      /Playing from banished requires/,
    );
    Bravo.play(nimblismBlue, { from: "banished" });
    game.helpers.resolveUntilIdle();
    Bravo.playAttack(snatchRed, { from: "banished" });
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(game.as(dash)).toHaveLife(15);
  });

  it("allows normal end-of-turn draws and does not carry the play permission into a later turn", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [highOctaneRed],
        deckTop: [snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 8,
      },
      { hero: dash, arena: [chainsOfMephetisBlue], hand: [], deck: 8 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(highOctaneRed);
    game.helpers.resolveUntilIdle();
    expectFabCard(Bravo, snatchRed).toBeIn("banished");
    Bravo.endTurn();
    game.helpers.resolveUntilIdle({ optionalBoolean: false });
    expectFabPlayer(Bravo).toHaveHandCount(4);
    expectFabPlayer(Dash).toHaveHandCount(4);
    Dash.endTurn();
    game.helpers.resolveUntilIdle();
    expect(() => Bravo.playAttack(snatchRed, { from: "banished" })).toThrow(
      /Playing from banished requires/,
    );
    expectFabCard(Bravo, snatchRed).toBeIn("banished");
  });

  it("boundary: playing this from hand enters without a doom counter", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [chainsOfMephetisBlue],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(chainsOfMephetisBlue);
    game.untilIdle();

    expectFabCard(Bravo, chainsOfMephetisBlue).toBeIn("arena").toHaveCounters(0, "doom");
  });

  it("timing: at the start of your turn this is destroyed unless a doom counter is removed", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [chainsOfMephetisBlue],
        actionPoints: 1,
        life: 20,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(chainsOfMephetisBlue);
    game.untilIdle();
    Bravo.endTurn();
    game.as(dash).endTurn();
    game.untilIdle({ optionals: "decline" });

    expectFabCard(Bravo, chainsOfMephetisBlue).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveLife(20);
  });
});
