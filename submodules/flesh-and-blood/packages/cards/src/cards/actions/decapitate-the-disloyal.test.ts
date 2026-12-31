import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  decapitateTheDisloyalRed,
  decapitateTheDisloyalYellow,
  decapitateTheDisloyalBlue,
} from "./decapitate-the-disloyal.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Decapitate the Disloyal (MPA033) AAA", () => {
  describe.each([decapitateTheDisloyalRed, decapitateTheDisloyalYellow, decapitateTheDisloyalBlue])(
    "%s",
    (card) => {
      it.each([
        [false, snatchRed, 1],
        [false, prowlRed, 0],
      ] as const)(
        "checks the task at banish time, infected = %s, card = %s",
        (infected, top, silver) => {
          const game = FabTestEngine.start(
            { hero: bravo, hand: [card], resourcePoints: 2, actionPoints: 1, deck: 6 },
            {
              hero: dash,
              arena: infected ? [fabToken("inertia")] : [],
              hand: [],
              deckTop: [top],
              life: 20,
              deck: 6,
            },
            FAB_MANUAL_HARNESS,
          );
          const Bravo = game.as(bravo);
          Bravo.playAttack(card);
          game.closeCombat({ ordering: "listed" });
          expectFabCard(game.as(dash), top).toBeBanished();
          expectFabPlayer(Bravo).toHaveTokenCount("silver", silver).toHaveActiveContract(null);
        },
      );
    },
  );
});
