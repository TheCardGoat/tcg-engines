import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { concoctAgonyYellow } from "./concoct-agony.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { hissRed } from "../attack-reactions/hiss.ts";
import { hissYellow } from "../attack-reactions/hiss.ts";
import { hissBlue } from "../attack-reactions/hiss.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Concoct Agony (MPA018) AAA", () => {
  it.each([2, 3])(
    "checks reaction count %i before adding power and banishing the hit hero's arsenal",
    (count) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [concoctAgonyYellow, hissRed, hissYellow, hissBlue],
          actionPoints: 1,
          resourcePoints: 3,
          deck: 6,
        },
        { hero: dash, hand: [], arsenal: [snatchRed], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(concoctAgonyYellow);
      game.toReaction("attacker");
      Bravo.must.playReaction(hissRed);
      Bravo.must.playReaction(hissYellow);
      if (count === 3) Bravo.must.playReaction(hissBlue);
      game.closeCombat({ ordering: "listed", entityTargets: "maximum" });
      expectFabPlayer(Dash).toHaveLife(count === 3 ? 9 : 13);
      expectFabCard(Dash, snatchRed).toBeIn(count === 3 ? "banished" : "arsenal");
    },
  );
});
