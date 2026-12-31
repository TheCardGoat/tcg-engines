import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectFabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { babazaBloodbeatHeartfather } from "./babaza-bloodbeat-heartfather.ts";
import { dash } from "../heroes/dash.ts";
import { beatOfSavageryBlue } from "../actions/beat-of-savagery.ts";
import { beastModeRed } from "../actions/beast-mode.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Babaza, Bloodbeat Heartfather (MPB002) AAA", () => {
  it.each(["agility", "might", "self", "opponent"] as const)(
    "requires beat chest before choosing %s and taps once",
    (mode) => {
      const game = FabTestEngine.start(
        {
          hero: babazaBloodbeatHeartfather,
          hand: [beatOfSavageryBlue, beastModeRed, woundingBlowRed],
          deck: 6,
          actionPoints: 1,
        },
        { hero: dash, hand: [snatchRed], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Babaza = game.as(babazaBloodbeatHeartfather);
      const Dash = game.as(dash);
      Babaza.expectActivationRejected(babazaBloodbeatHeartfather);
      Babaza.play(beatOfSavageryBlue, {
        beatChest: true,
        beatChestInstanceId: Babaza.findCardInZone("hand", beastModeRed),
      });
      game.untilIdle();
      Babaza.activate(babazaBloodbeatHeartfather);
      game.advanceToDecision(Babaza, "effect-resolution");
      Babaza.choose(mode === "agility" ? "option-0" : mode === "might" ? "option-1" : "option-2");
      if (mode === "self" || mode === "opponent") {
        game.advanceToDecision(Babaza, "effect-resolution");
        Babaza.choose(mode === "self" ? "option-0" : "option-1");
      }
      game.untilIdle();
      expectFabToken(game, "agility").toHaveCount(mode === "agility" ? 1 : 0);
      expectFabToken(game, "might").toHaveCount(mode === "might" ? 1 : 0);
      expectFabCard(Babaza, woundingBlowRed).toBeIn(mode === "self" ? "banished" : "hand");
      expectFabCard(Dash, snatchRed).toBeIn(mode === "opponent" ? "banished" : "hand");
      expectFabCard(Babaza, babazaBloodbeatHeartfather).toBeTapped();
      Babaza.expectActivationRejected(babazaBloodbeatHeartfather);
    },
  );
});
