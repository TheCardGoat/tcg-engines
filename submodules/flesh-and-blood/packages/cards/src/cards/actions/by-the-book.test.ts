import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
  expectFabUnplayable,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { tomeOfFyendalYellow } from "./tome-of-fyendal.ts";
import { snatchRed } from "./snatch.ts";
import { byTheBookBlue } from "./by-the-book.ts";

describe("By the Book (PEN289) AAA", () => {
  it("happy: with less life than the other hero this plays as an Instant during combat", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      {
        hero: bravo,
        hand: [byTheBookBlue],
        life: 10,
        deck: 6,
      },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Bravo = game.as(bravo);

    game.as(dash).play(snatchRed, { target: Bravo.id });
    game.as(dash).pass();
    Bravo.play(byTheBookBlue);
    game.advanceCombatTo("defend");
    expectFabCard(Bravo, byTheBookBlue).toBeIn("arena");
    Bravo.defendWith();
    game.closeCombat({ optionals: "accept" });
    expectFabPlayer(Bravo).toHaveLife(6);
    expectFabPlayer(game.as(dash)).toHaveHandCount(0);
  });

  it("boundary: with equal life this is not an Instant during combat", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      {
        hero: bravo,
        hand: [byTheBookBlue],
        life: 20,
        deck: 6,
      },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Bravo = game.as(bravo);

    game.as(dash).play(snatchRed, { target: Bravo.id });
    game.as(dash).pass();
    expectFabUnplayable(
      () => Bravo.play(byTheBookBlue),
      /action card is not legal in the current layer position/,
    );
    expectFabCard(Bravo, byTheBookBlue).toBeIn("hand");
  });

  it("stops draws for either hero until its controller's next action phase, but allows refill", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [byTheBookBlue, tomeOfFyendalYellow],
        resourcePoints: 1,
        actionPoints: 2,
        deck: [snatchRed, snatchRed, snatchRed, snatchRed, snatchRed, snatchRed],
      },
      { hero: dash, hand: [tomeOfFyendalYellow, snatchRed], deck: 10 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(byTheBookBlue);
    game.untilIdle();
    expectFabCard(Bravo, byTheBookBlue).toBeIn("arena");
    Bravo.play(tomeOfFyendalYellow);
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveHandCount(0);

    Bravo.endTurn();
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveHandCount(4);
    expectFabCard(Bravo, byTheBookBlue).toBeIn("arena");
    Dash.must.pitch(snatchRed).play(tomeOfFyendalYellow);
    game.untilIdle();
    expectFabPlayer(Dash).toHaveHandCount(2);

    Dash.endTurn();
    game.untilIdle();
    expectFabCard(Bravo, byTheBookBlue).toBeIn("graveyard");
    Bravo.playAttack(snatchRed);
    game.closeCombat({ optionals: "accept" });
    expectFabPlayer(Bravo).toHaveHandCount(4);
  });
});
