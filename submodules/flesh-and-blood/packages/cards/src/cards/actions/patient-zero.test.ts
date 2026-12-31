import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { patientZeroRed, patientZeroYellow, patientZeroBlue } from "./patient-zero.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { silver } from "../tokens/silver.ts";

describe("Patient Zero (OBK126) AAA", () => {
  describe.each([
    [patientZeroRed, 3],
    [patientZeroYellow, 2],
    [patientZeroBlue, 1],
  ] as const)("%s", (card, power) => {
    it.each([true, false])("gives a disease only when this hits = %s", (hit) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [card],
          arena: [fabToken("inertia"), silver],
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [woundingBlowRed], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(card);
      if (!hit) Dash.defendWith(woundingBlowRed);
      game.closeCombat({ ordering: "listed", entityTargets: "maximum" });
      expectFabPlayer(Dash).toHaveLife(hit ? 20 - power : 20);
      expectFabPlayer(Dash).toHaveTokenCount("inertia", hit ? 1 : 0);
      expectFabPlayer(Bravo).toHaveTokenCount("inertia", hit ? 0 : 1);
      expectFabPlayer(Bravo).toHaveTokenCount("silver", 1);
    });
  });
});
