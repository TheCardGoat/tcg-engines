import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { isolationVestment } from "./isolation-vestment.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundExcavationRed } from "../actions/wound-excavation.ts";
import { aetherAshwing } from "../tokens/aether-ashwing.ts";

describe("Isolation Vestment (AMO004) AAA", () => {
  it.each([
    [true, false, 1],
    [false, false, 0],
    [true, true, 0],
  ] as const)(
    "quotes the correct cost against an infected hero = %s, ally = %s",
    (infected, ally, remaining) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          chest: [isolationVestment],
          hand: [woundExcavationRed],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          arena: infected ? [fabToken("inertia"), aetherAshwing] : [aetherAshwing],
          hand: [],
          life: 20,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.activate(isolationVestment);
      game.untilIdle();
      expectFabPlayer(Bravo).toHaveAP(1);
      Bravo.playAttack(woundExcavationRed, {
        target: ally ? Dash.cardIn("arena", aetherAshwing).instanceId : Dash,
      });
      expectFabPlayer(Bravo).toHaveResourceCount(remaining);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveLife(ally ? 20 : 15);
    },
  );
});
