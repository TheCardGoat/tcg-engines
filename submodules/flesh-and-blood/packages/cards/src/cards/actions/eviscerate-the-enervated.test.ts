import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  eviscerateTheEnervatedRed,
  eviscerateTheEnervatedYellow,
  eviscerateTheEnervatedBlue,
} from "./eviscerate-the-enervated.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Eviscerate the Enervated (AMO009) AAA", () => {
  describe.each([
    eviscerateTheEnervatedRed,
    eviscerateTheEnervatedYellow,
    eviscerateTheEnervatedBlue,
  ])("%s", (card) => {
    it.each([
      [true, snatchRed, 1],
      [false, snatchRed, 0],
    ] as const)(
      "checks the task at banish time, infected = %s, card = %s",
      (infected, top, silver) => {
        const game = FabTestEngine.start(
          { hero: bravo, hand: [card], resourcePoints: 1, actionPoints: 1, deck: 6 },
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
  });
});
