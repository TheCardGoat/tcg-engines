import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { sickIntentRed } from "./sick-intent.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { seedInertiaBlue } from "../instants/seed-inertia.ts";

describe("Sick Intent (MPA027) AAA", () => {
  it.each(["frailty", "inertia", "bloodrot-pox"])(
    "pays for creating %s under the opposing hero and ignores your own token",
    (token) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [sickIntentRed, seedInertiaBlue],
          actionPoints: 1,
          resourcePoints: 2,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(sickIntentRed);
      game.toReaction("attacker");
      Bravo.play(seedInertiaBlue);
      game.advanceToDecision(Bravo, "effect-resolution");
      expectFabPlayer(Bravo).toHaveTokenCount("silver", 1);
      Bravo.choose(token);
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveTokenCount(token, token === "inertia" ? 2 : 1);
      expectFabPlayer(Bravo).toHaveTokenCount("silver", 2);
    },
  );
});
