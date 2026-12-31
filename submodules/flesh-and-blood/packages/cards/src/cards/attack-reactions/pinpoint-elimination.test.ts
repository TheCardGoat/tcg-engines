import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { pinpointEliminationBlue } from "./pinpoint-elimination.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Pinpoint Elimination (MPA055) AAA", () => {
  it.each(["Snatch", "Bravo"])(
    "reveals their deck top and pays Silver only on a match, name = %s",
    (name) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [pinpointEliminationBlue, prowlRed],
          resourcePoints: 2,
          actionPoints: 1,
          deck: 6,
          life: 20,
        },
        { hero: dash, hand: [], actionPoints: 1, deck: 6, deckTop: [snatchRed], life: 20 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(prowlRed);
      game.toReaction("attacker");
      Bravo.must.playReaction(pinpointEliminationBlue);
      game.advanceToDecision(Bravo, "effect-resolution");
      Bravo.choose(name);
      game.closeCombat({ ordering: "listed" });
      game.helpers.expectLog("flesh-and-blood.name-card", { playerId: Bravo.id, cardName: name });
      game.helpers.expectLog("flesh-and-blood.reveal", { cardName: "Snatch" });
      if (name === "Snatch") expectFabCard(Dash, snatchRed).toBeBanished();
      else {
        expect(Dash.zone("deck").at(-1)).toBe(snatchRed.canonicalId);
        expect(Dash.zone("banished")).toHaveLength(0);
      }
      expectFabPlayer(Bravo).toHaveTokenCount("silver", name === "Snatch" ? 1 : 0);
    },
  );
});
