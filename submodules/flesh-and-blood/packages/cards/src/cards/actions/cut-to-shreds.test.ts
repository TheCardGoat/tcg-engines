import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { cutToShredsRed } from "./cut-to-shreds.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { morbidShears } from "../weapons/morbid-shears.ts";

describe("Cut to Shreds (LSS027) AAA", () => {
  it.each(["accept", "decline"] as const)(
    "grants piercing only for a successful tap (%s)",
    (optionals) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [morbidShears],
          actionPoints: 1,
          resourcePoints: 3,
          hand: [cutToShredsRed],
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(cutToShredsRed, { optionals, entityTargets: "maximum" });
      if (optionals === "accept") {
        expectFabCard(Bravo, morbidShears).toBeTapped();
        expectCombat(game).toHaveKeyword("piercing");
      } else {
        expectFabCard(Bravo, morbidShears).toBeReady();
        expectCombat(game).notToHaveKeyword("piercing");
      }
    },
  );
  it("cannot tap the same Shears a second time", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [{ card: morbidShears, state: { tapped: true } }],
        actionPoints: 1,
        resourcePoints: 3,
        hand: [cutToShredsRed],
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(bravo).playAttack(cutToShredsRed, { optionals: "accept", entityTargets: "maximum" });
    expectCombat(game).notToHaveKeyword("piercing");
  });
});
