import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  virulentCascadeRed,
  virulentCascadeYellow,
  virulentCascadeBlue,
} from "./virulent-cascade.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";

describe("Virulent Cascade (OBK003) AAA", () => {
  describe.each([
    [virulentCascadeRed, 3],
    [virulentCascadeYellow, 2],
    [virulentCascadeBlue, 1],
  ] as const)("%s", (card, power) => {
    it.each([
      [true, "sample3", "exertion"],
      [false, "sample1", "exertion"],
      [true, "fab-test", "inertia"],
      [true, "sample1", "bloodrot-pox"],
    ] as const)(
      "records a random disease and rewards two infected heroes, defender infected = %s, seed = %s",
      (infected, seed, token) => {
        const game = FabTestEngine.start(
          { hero: bravo, hand: [card], actionPoints: 1, deck: 6 },
          { hero: dash, hand: [], arena: infected ? [fabToken("frailty")] : [], life: 20, deck: 6 },
          { ...FAB_MANUAL_HARNESS, seed },
        );
        const Bravo = game.as(bravo);
        const Dash = game.as(dash);
        Bravo.playAttack(card);
        expectFabPlayer(Bravo).toHaveTokenCount(token, 1);
        game.closeCombat({ ordering: "listed" });
        expectFabPlayer(Dash).toHaveLife(20 - power - (infected ? 1 : 0));
        expectFabPlayer(Bravo).toHaveAP(infected ? 1 : 0);
      },
    );
  });
});
