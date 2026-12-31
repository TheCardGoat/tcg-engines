import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { tailoredTargetingRed } from "./tailored-targeting.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { woundingBlowBlue } from "../actions/wounding-blow.ts";
import { snatchRed } from "../actions/snatch.ts";
import { snatchBlue } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { pinpointEliminationBlue } from "../attack-reactions/pinpoint-elimination.ts";

describe("Tailored Targeting (MPA029) AAA", () => {
  it.each([
    ["Snatch", true, 3, 2],
    ["Bravo", true, 1, 0],
    ["Snatch", false, 0, 0],
  ] as const)("repeats while matching %s, hit = %s", (name, hit, banished, silver) => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [tailoredTargetingRed], actionPoints: 1, deck: 6 },
      {
        hero: dash,
        hand: [woundingBlowRed, woundingBlowBlue],
        life: 20,
        deck: 6,
        deckTop: [snatchRed, nimblismBlue, snatchBlue, snatchRed],
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(tailoredTargetingRed, { stopAt: "on-attack" });
    game.advanceToDecision(Bravo, "effect-resolution");
    Bravo.choose(name);
    if (!hit) {
      game.advanceCombatTo("defend");
      Dash.defendWith(woundingBlowRed, woundingBlowBlue);
    }
    game.closeCombat({ ordering: "listed" });
    expect(Dash.zone("banished")).toHaveLength(banished);
    expectFabPlayer(Bravo).toHaveTokenCount("silver", silver);
  });
  it.each([true, false])(
    "keeps the contract's own name when another effect names a different card, second effect matches = %s",
    (matches) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [tailoredTargetingRed, pinpointEliminationBlue],
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          hand: [],
          life: 20,
          deck: 6,
          deckTop: matches ? [nimblismBlue, snatchRed, nimblismBlue] : [nimblismBlue, snatchRed],
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(tailoredTargetingRed, { stopAt: "on-attack" });
      game.advanceToDecision(Bravo, "effect-resolution");
      Bravo.choose("Snatch");
      game.toReaction("attacker");
      Bravo.must.playReaction(pinpointEliminationBlue);
      game.advanceToDecision(Bravo, "effect-resolution");
      Bravo.choose(matches ? "Nimblism" : "Bravo");
      game.closeCombat({ ordering: "listed" });
      expect(Dash.zone("banished")).toHaveLength(matches ? 3 : 2);
      expectFabPlayer(Bravo).toHaveTokenCount("silver", matches ? 2 : 1);
    },
  );
});
