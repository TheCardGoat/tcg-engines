import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { easyPreyRed, easyPreyYellow, easyPreyBlue } from "./easy-prey.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Easy Prey (MPA115) AAA", () => {
  describe.each([
    [easyPreyRed, 3],
    [easyPreyYellow, 2],
    [easyPreyBlue, 1],
  ] as const)("%s", (card, bonus) => {
    it.each([true, false])("changes power only while the defender is infected = %s", (infected) => {
      const game = FabTestEngine.start(
        { hero: arakni, hand: [prowlRed, card], actionPoints: 1, deck: 6 },
        { hero: dash, arena: infected ? [fabToken("inertia")] : [], hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      Arakni.playAttack(prowlRed);
      game.toReaction("attacker");
      Arakni.must.playReaction(card);
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(17 - (infected ? bonus : 0));
    });
  });
});
