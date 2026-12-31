import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { fury } from "./fury.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { beatOfSavageryBlue } from "../actions/beat-of-savagery.ts";

describe("Fury (MPB131) AAA", () => {
  it.each([true, false])(
    "Fury at the start of the turn counts without a discard, present %s",
    (present) => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [], deck: 6, intellect: 0 },
        {
          hero: bravo,
          hand: [beatOfSavageryBlue],
          arena: present ? [fury] : [],
          deck: 6,
          intellect: 0,
          resourcePoints: 0,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle();
      expect(Bravo.zone("arena")).not.toContain(fury.canonicalId);
      Bravo.play(beatOfSavageryBlue);
      game.untilIdle();
      expectFabPlayer(Bravo).toHaveResourceCount(present ? 4 : 0);
    },
  );
});
