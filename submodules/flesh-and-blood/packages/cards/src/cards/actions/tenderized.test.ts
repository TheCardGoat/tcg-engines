import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { tenderizedYellow } from "./tenderized.ts";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { deathbeatBludgeon } from "../weapons/deathbeat-bludgeon.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { woundingBlowBlue } from "../actions/wounding-blow.ts";

describe("Tenderized (MPB034) AAA", () => {
  it.each([
    [false, false, 20],
    [true, false, 26],
    [false, true, 30],
  ] as const)(
    "uses damage actually dealt by the club, first blocked %s, second blocked %s",
    (first, second, expected) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [deathbeatBludgeon],
          hand: [tenderizedYellow],
          deck: 6,
          actionPoints: 2,
          resourcePoints: 5,
        },
        { hero: dash, hand: [woundingBlowRed, woundingBlowBlue], life: 34, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.activateAttack(deathbeatBludgeon);
      if (first) Dash.defendWith(woundingBlowRed);
      game.closeCombat();
      Bravo.playAttack(tenderizedYellow);
      if (second) Dash.defendWith(woundingBlowRed, woundingBlowBlue);
      game.closeCombat();
      expectFabPlayer(Dash).toHaveLife(expected);
    },
  );
});
