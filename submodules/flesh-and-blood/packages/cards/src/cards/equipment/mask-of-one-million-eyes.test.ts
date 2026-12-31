import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { maskOfOneMillionEyes } from "./mask-of-one-million-eyes.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { prowlRed } from "../actions/prowl.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Mask of One Million Eyes (MPA009) AAA", () => {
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
          graveyard: [maskOfOneMillionEyes],
          arena: count === 1 ? [silver] : [silver, silver],
          intellect: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle({ optionals, entityTargets: "maximum" });
      expectFabCard(Bravo, maskOfOneMillionEyes).toBeIn(paid ? "head" : "graveyard");
      expect(Bravo.cardsIn("arena", silver)).toHaveLength(paid ? 0 : count);
    },
  );
  it("can put a previous hand card below the deck after drawing", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        head: [maskOfOneMillionEyes],
        hand: [prowlRed, snatchRed],
        actionPoints: 1,
        deckTop: [nimblismBlue],
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(prowlRed);
    game.toReaction("attacker");
    Bravo.activate(maskOfOneMillionEyes);
    game.closeCombat({ entityTargets: "pause" });
    expectFabPlayer(Bravo).toHaveHandCount(2);
    Bravo.targetRequired(Bravo.cardIn("hand", snatchRed));
    game.closeCombat();
    expectFabCard(Bravo, nimblismBlue).toBeIn("hand");
    expect(Bravo.zone("deck")[0]).toBe(snatchRed.canonicalId);
  });
});
