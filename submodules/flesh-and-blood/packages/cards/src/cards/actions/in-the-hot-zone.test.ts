import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { inTheHotZoneRed, inTheHotZoneYellow, inTheHotZoneBlue } from "./in-the-hot-zone.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("In the Hot Zone (MPA082) AAA", () => {
  it.each([inTheHotZoneRed, inTheHotZoneYellow, inTheHotZoneBlue])(
    "infects only the attacker on declaration of %s",
    (card) => {
      const game = FabTestEngine.start(
        { hero: arakni, hand: [card], resourcePoints: 1, actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      Arakni.playAttack(card);
      expectFabPlayer(Arakni).toHaveTokenCount("bloodrot-pox", 1);
      expectFabPlayer(game.as(dash)).toHaveTokenCount("bloodrot-pox", 0);
    },
  );
  it("does not infect its owner when used to defend", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: arakni, hand: [inTheHotZoneBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    game.as(dash).playAttack(snatchRed);
    Arakni.defendWith(inTheHotZoneBlue);
    game.closeCombat();
    expectFabPlayer(Arakni).toHaveTokenCount("bloodrot-pox", 0);
  });
});
