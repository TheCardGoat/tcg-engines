import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { flipTheScriptBlue } from "./flip-the-script.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Flip the Script (MPA021) AAA", () => {
  it.each([true, false])(
    "rewards the replacement attack only when the original leaves the chain, swap = %s",
    (swap) => {
      const game = FabTestEngine.start(
        { hero: uzuri, hand: [flipTheScriptBlue, woundingBlowRed], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Uzuri = game.as(uzuri);
      const Dash = game.as(dash);
      Uzuri.playAttack(flipTheScriptBlue);
      game.toReaction("attacker");
      if (swap) Uzuri.activate(uzuri, { entityTargets: "maximum" });
      game.closeCombat({ ordering: "listed", entityTargets: "maximum", optionals: "decline" });
      if (swap) expect(Uzuri.zone("deck")[0]).toBe(flipTheScriptBlue.canonicalId);
      else expectFabCard(Uzuri, flipTheScriptBlue).toBeIn("graveyard");
      expectFabPlayer(Dash).toHaveLife(swap ? 15 : 19);
      expectFabPlayer(Uzuri).toHaveAP(0);
    },
  );
});
