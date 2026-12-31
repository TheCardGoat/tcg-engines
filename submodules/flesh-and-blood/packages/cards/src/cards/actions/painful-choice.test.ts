import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { painfulChoiceRed } from "./painful-choice.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Painful Choice (MPA023) AAA", () => {
  it.each([
    [false, false, true],
    [true, false, true],
    [true, true, true],
    [true, false, false],
  ] as const)(
    "attacker pays = %s, defender banishes = %s, has cards = %s",
    (pay, escape, hasCards) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [painfulChoiceRed, woundingBlowRed], actionPoints: 1, deck: 6 },
        { hero: dash, hand: hasCards ? [snatchRed, nimblismBlue] : [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(painfulChoiceRed, { stopAt: "on-attack" });
      game.advanceToDecision(Bravo, "boolean");
      Bravo.chooseBoolean(pay);
      if (pay && hasCards) {
        game.advanceToDecision(Dash, "boolean");
        Dash.chooseBoolean(escape);
        if (escape) Dash.targetRequired(Dash.cardIn("hand", snatchRed));
      }
      game.closeCombat({ ordering: "listed" });
      if (pay) expect(Bravo.zone("deck")[0]).toBe(woundingBlowRed.canonicalId);
      else expectFabCard(Bravo, woundingBlowRed).toBeIn("hand");
      if (hasCards) {
        expectFabCard(Dash, nimblismBlue).toBeIn("hand");
        expectFabCard(Dash, snatchRed).toBeIn(escape ? "banished" : "hand");
      }
      expectFabPlayer(Dash).toHaveLife(pay && !escape ? 13 : 17);
    },
  );
});
