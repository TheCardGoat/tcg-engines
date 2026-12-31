import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { beatOfSavageryBlue } from "./beat-of-savagery.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { beastModeRed } from "../actions/beast-mode.ts";

describe("Beat of Savagery (MPB117) AAA", () => {
  it.each([true, false])("gains four resources only after beating chest, paid %s", (pay) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [beatOfSavageryBlue, beastModeRed],
        deck: 6,
        actionPoints: 1,
        resourcePoints: 0,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.play(
      beatOfSavageryBlue,
      pay
        ? { beatChest: true, beatChestInstanceId: Bravo.findCardInZone("hand", beastModeRed) }
        : { beatChest: false },
    );
    game.untilIdle();
    expectFabPlayer(Bravo)
      .toHaveAP(1)
      .toHaveResourceCount(pay ? 4 : 0);
    expectFabCard(Bravo, beastModeRed).toBeIn(pay ? "graveyard" : "hand");
  });
});
