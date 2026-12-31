import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { plagueMask } from "./plague-mask.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { infectRed } from "../actions/infect.ts";
import { agileWindupRed } from "../actions/agile-windup.ts";

describe("Plague Mask (AMO003) AAA", () => {
  it.each([true, false])(
    "denies disease tokens after activation = %s without stopping Agility",
    (protect) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [infectRed], actionPoints: 1, deck: 6 },
        { hero: dash, head: [plagueMask], hand: [agileWindupRed], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(infectRed);
      game.toReaction("defender");
      if (protect) {
        Dash.activate(plagueMask);
        game.passBoth();
        game.helpers.passPriorityTo(Dash);
      }
      Dash.activate(agileWindupRed);
      game.closeCombat({ ordering: "listed" });
      expectFabCard(Dash, plagueMask).toBeIn(protect ? "graveyard" : "head");
      expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", protect ? 0 : 1);
      expectFabPlayer(Dash).toHaveTokenCount("agility", 1);
    },
  );
});
