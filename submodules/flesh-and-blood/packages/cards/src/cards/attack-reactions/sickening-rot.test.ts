import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { sickeningRotBlue } from "./sickening-rot.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Sickening Rot (MPA058) AAA", () => {
  it.each([
    [true, "accept"],
    [true, "decline"],
    [false, "accept"],
  ] as const)(
    "affects the defending hero only if infected = %s, payment = %s",
    (infected, optionals) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [prowlRed, sickeningRotBlue],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          life: 20,
          deck: 6,
          hand: [],
          resourcePoints: 3,
          arena: infected ? [fabToken("inertia")] : [],
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(prowlRed);

      game.toReaction("attacker");
      Bravo.must.playReaction(sickeningRotBlue);
      if (infected) {
        game.advanceToDecision(Dash, "boolean");
        Dash.chooseBoolean(optionals === "accept");
      }
      game.closeCombat({ ordering: "listed", optionals });
      expectFabPlayer(Dash).toHaveLife(infected && optionals === "decline" ? 15 : 17);
      expectFabPlayer(Dash).toHaveResourceCount(infected && optionals === "accept" ? 0 : 3);
      expectFabPlayer(Bravo).toHaveResourceCount(0);
    },
  );
});
