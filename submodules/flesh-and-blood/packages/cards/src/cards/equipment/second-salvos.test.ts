import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { secondSalvos } from "./second-salvos.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { drMortimer } from "../heroes/dr-mortimer.ts";

describe("Second Salvos (AMO006) AAA", () => {
  it.each([
    [1, "accept", false],
    [2, "decline", false],
    [2, "accept", true],
  ] as const)(
    "returns from the graveyard only with both Silver, count = %i, choice = %s",
    (count, optionals, paid) => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [], deck: 6, intellect: 0 },
        {
          hero: bravo,
          hand: [],
          graveyard: [secondSalvos],
          arena: count === 1 ? [silver] : [silver, silver],
          intellect: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle({ optionals, entityTargets: "maximum" });
      expectFabCard(Bravo, secondSalvos).toBeIn(paid ? "legs" : "graveyard");
      expect(Bravo.cardsIn("arena", silver)).toHaveLength(paid ? 0 : count);
    },
  );
  it("destroys the legs to untap its controller's hero", () => {
    const game = FabTestEngine.start(
      { hero: drMortimer, legs: [secondSalvos], hand: [], deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Mortimer = game.as(drMortimer);
    Mortimer.activate(drMortimer, {
      abilityId: drMortimer.canonicalId + ":instantTapCureDiseaseOpponentControlsCreateSilverToken",
    });
    game.untilIdle();
    expectFabCard(Mortimer, drMortimer).toBeTapped();
    Mortimer.activate(secondSalvos);
    game.untilIdle();
    expectFabCard(Mortimer, drMortimer).toBeReady();
    expectFabCard(Mortimer, secondSalvos).toBeIn("graveyard");
  });
});
