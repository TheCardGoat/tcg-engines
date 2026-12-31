import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  breakDownTheBloodlineRed,
  breakDownTheBloodlineYellow,
  breakDownTheBloodlineBlue,
} from "./break-down-the-bloodline.ts";
import { arakni } from "../heroes/arakni.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Break Down the Bloodline (MPA070) AAA", () => {
  describe.each([breakDownTheBloodlineRed, breakDownTheBloodlineYellow, breakDownTheBloodlineBlue])(
    "%s",
    (card) => {
      it.each([
        [arakni, prowlRed, 1],
        [arakni, snatchRed, 0],
        [bravo, prowlRed, 0],
      ] as const)(
        "requires Arakni for banish and an Assassin card for Silver",
        (hero, top, silver) => {
          const game = FabTestEngine.start(
            { hero, hand: [card], resourcePoints: 2, actionPoints: 1, deck: 6 },
            { hero: dash, hand: [], deckTop: [top], life: 20, deck: 6 },
            FAB_MANUAL_HARNESS,
          );
          const attacker = game.as(hero);
          attacker.playAttack(card, { optionals: "decline" });
          if (hero !== arakni) expectFabPlayer(attacker).toHaveActiveContract(null);
          game.closeCombat({ optionals: "decline", ordering: "listed" });
          expect(game.as(dash).zone("banished")).toEqual(hero === arakni ? [top.canonicalId] : []);
          expectFabPlayer(attacker).toHaveTokenCount("silver", silver);
        },
      );
    },
  );
});
