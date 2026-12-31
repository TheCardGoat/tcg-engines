import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { darkArcanitePlating } from "./dark-arcanite-plating.ts";
import { chane } from "../heroes/chane.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Dark Arcanite Plating", () => {
  for (const [attacker, prevent, life] of [
    [chane, true, 17],
    [chane, false, 16],
    [bravo, false, 16],
  ] as const) {
    it(`CR 8.3.47, ${attacker.slug} deals damage, prevention ${prevent}`, () => {
      const game = FabTestEngine.start(
        { hero: attacker, hand: [snatchRed], deck: 6 },
        { hero: dash, chest: [darkArcanitePlating], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const defender = game.as(dash);
      game.as(attacker).playAttack(snatchRed);
      defender.defendWith([]);
      game.closeCombat({
        optionals: attacker === bravo ? "throw" : prevent ? "accept" : "decline",
      });
      expectFabPlayer(defender).toHaveLife(life);
      expectFabCard(defender, darkArcanitePlating).toBeIn(prevent ? "graveyard" : "chest");
    });
  }
});
