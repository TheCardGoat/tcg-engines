import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { cogwerxGyrostriders } from "./cogwerx-gyrostriders.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Cogwerx Gyrostriders (FAB560) AAA", () => {
  it("untaps the hero, disables the second ability for this turn and stays tapped during cleanup", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        heroState: { tapped: true },
        hand: [],
        legs: [cogwerxGyrostriders],
        deck: 6,
        intellect: 0,
      },
      { hero: dash, deck: 6, hand: [], intellect: 0 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activate(cogwerxGyrostriders, { abilityId: cogwerxGyrostriders.canonicalId + ":unwind" });
    game.untilIdle();
    expectFabCard(Bravo, bravo).toBeReady();
    expectFabCard(Bravo, cogwerxGyrostriders).toBeTapped();
    Bravo.expectActivationRejected(cogwerxGyrostriders, cogwerxGyrostriders.canonicalId + ":burst");
    Bravo.endTurn();
    game.untilIdle();
    expectFabCard(Bravo, cogwerxGyrostriders).toBeTapped();
    game.as(dash).endTurn();
    game.untilIdle();
    Bravo.activate(cogwerxGyrostriders, { abilityId: cogwerxGyrostriders.canonicalId + ":burst" });
    game.untilIdle();
    expectFabCard(Bravo, cogwerxGyrostriders).toBeIn("graveyard");
  });
  it.each(["hand", "arsenal"] as const)(
    "destroying this grants go again only from arsenal, origin %s",
    (from) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: from === "hand" ? [woundingBlowRed] : [],
          arsenal: from === "arsenal" ? [woundingBlowRed] : [],
          legs: [cogwerxGyrostriders],
          deck: 6,
          actionPoints: 1,
        },
        { hero: dash, deck: 6, hand: [] },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.activate(cogwerxGyrostriders, {
        abilityId: cogwerxGyrostriders.canonicalId + ":burst",
      });
      game.untilIdle();
      Bravo.playAttack(woundingBlowRed, { from });
      game.closeCombat();
      expectFabPlayer(Bravo).toHaveAP(from === "arsenal" ? 1 : 0);
    },
  );
});
