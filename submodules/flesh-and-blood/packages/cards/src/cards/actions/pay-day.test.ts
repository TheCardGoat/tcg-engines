import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { eradicateYellow } from "./eradicate.ts";
import { payDayBlue } from "./pay-day.ts";
import { wageGoldYellow } from "./wage-gold.ts";

describe("Pay Day (Blue) (DYN123) AAA", () => {
  it.each([true, false])(
    "tracks only cards banished while the contract exists, new match = %s",
    (match) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [eradicateYellow, payDayBlue],
          resourcePoints: 1,
          actionPoints: 2,
          deck: 6,
        },
        {
          hero: dash,
          hand: [],
          life: 20,
          banished: [wageGoldYellow],
          deck: match ? [wageGoldYellow] : [],
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(eradicateYellow);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Bravo).toHaveTokenCount("silver", match ? 1 : 0);
      Bravo.play(payDayBlue);
      game.untilIdle();
      expectFabPlayer(Bravo).toHaveTokenCount("silver", match ? 5 : 0);
      expectFabCard(Bravo, payDayBlue).toBeIn("graveyard");
    },
  );

  it("boundary: no contract completed this turn → no Silver, card still resolves", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [payDayBlue],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(payDayBlue);
    game.untilIdle();

    expectFabPlayer(Bravo).toHaveTokenCount("silver", 0);
    expectFabCard(Bravo, payDayBlue).toBeIn("graveyard");
  });

  it("timing: Pay Day resolved before the completion does not fire retroactively", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [payDayBlue, eradicateYellow],
        resourcePoints: 2,
        actionPoints: 2,
        deck: 6,
      },
      {
        hero: dash,
        life: 20,
        deck: [wageGoldYellow],
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    // Pay Day first: no contract has completed yet this turn → nothing.
    Bravo.play(payDayBlue);
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 0);

    // The contract completes only now; Pay Day has already resolved.
    Bravo.playAttack(eradicateYellow);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 1);
  });
});
