import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { sneakingExhaustionRed } from "./sneaking-exhaustion.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { hissRed } from "../attack-reactions/hiss.ts";

describe("Sneaking Exhaustion (MPA043) AAA", () => {
  it.each([true, false])(
    "gives the hit hero inertia only after an attack reaction on this link, reacted = %s",
    (reacted) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [sneakingExhaustionRed, hissRed],
          resourcePoints: 3,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(sneakingExhaustionRed);
      game.toReaction("attacker");
      if (reacted) Bravo.must.playReaction(hissRed);
      expectFabPlayer(Dash).toHaveTokenCount("inertia", 0);
      game.closeCombat();
      expectFabPlayer(Dash).toHaveTokenCount("inertia", reacted ? 1 : 0);
    },
  );
});
