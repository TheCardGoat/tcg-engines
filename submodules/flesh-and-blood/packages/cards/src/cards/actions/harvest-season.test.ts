import { describe, it } from "vitest";
import { FabTestEngine, expectFabCard, expectFabPlayer } from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { briar } from "../heroes/briar.ts";
import { harvestSeasonRed, harvestSeasonYellow, harvestSeasonBlue } from "./harvest-season.ts";

describe("Harvest Season family AAA", () => {
  it.each([
    { card: harvestSeasonRed, expected: 23 },
    { card: harvestSeasonYellow, expected: 22 },
    { card: harvestSeasonBlue, expected: 21 },
  ])(
    "$card.slug grants life when destroyed at the start of the action phase",
    ({ card, expected }) => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [], deck: 6 },
        {
          hero: briar,
          arena: [card],
          hand: [],
          deck: 6,
        },
      );
      const Briar = game.as(briar);

      game.as(dash).endTurn();
      game.untilIdle();

      expectFabCard(Briar, card).toBeIn("graveyard");
      expectFabPlayer(Briar).toHaveLife(expected);
    },
  );

  it("boundary: opponent action-phase start does not destroy this or gain you life", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        arena: [harvestSeasonRed],
        hand: [],
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
    );
    const Briar = game.as(briar);

    expectFabCard(Briar, harvestSeasonRed).toBeIn("arena");
    expectFabPlayer(Briar).toHaveLife(20);

    Briar.endTurn();
    game.untilIdle();

    expectFabCard(Briar, harvestSeasonRed).toBeIn("arena");
    expectFabPlayer(Briar).toHaveLife(20);
  });

  it("timing: you do not gain 3{h} until your action-phase start", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        arena: [harvestSeasonRed],
        hand: [],
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
    );
    const Briar = game.as(briar);

    expectFabCard(Briar, harvestSeasonRed).toBeIn("arena");
    expectFabPlayer(Briar).toHaveLife(20);
  });
});
