import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { continuedCoercionYellow } from "./continued-coercion.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Continued Coercion (MPA019) AAA", () => {
  it.each([true, false])(
    "rewards the replacement attack only when the original leaves the chain, swap = %s",
    (swap) => {
      const game = FabTestEngine.start(
        { hero: uzuri, hand: [continuedCoercionYellow, woundingBlowRed], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Uzuri = game.as(uzuri);
      const Dash = game.as(dash);
      Uzuri.playAttack(continuedCoercionYellow);
      game.toReaction("attacker");
      if (swap) Uzuri.activate(uzuri, { entityTargets: "maximum" });
      game.closeCombat({ ordering: "listed", entityTargets: "maximum", optionals: "decline" });
      if (swap) expect(Uzuri.zone("deck")[0]).toBe(continuedCoercionYellow.canonicalId);
      else expectFabCard(Uzuri, continuedCoercionYellow).toBeIn("graveyard");
      expectFabPlayer(Dash).toHaveLife(swap ? 16 : 18);
      expectFabPlayer(Uzuri).toHaveAP(swap ? 1 : 0);
    },
  );
});
