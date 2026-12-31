import { destructiveDeliberationRed } from "./destructive-deliberation.ts";
import { coaxACommotionRed } from "./coax-a-commotion.ts";
import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { selfDeterminationBlue } from "./self-determination.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { infectRed } from "../actions/infect.ts";
import { agileWindupRed } from "../actions/agile-windup.ts";

describe("Self-determination (MPA142) AAA", () => {
  it.each([true, false])(
    "denies the opposing hero's token under your control only after discarding = %s",
    (protect) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [infectRed], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [selfDeterminationBlue], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(infectRed);
      game.toReaction("defender");
      if (protect) Dash.activate(selfDeterminationBlue);
      game.closeCombat({ ordering: "listed" });
      expectFabCard(Dash, selfDeterminationBlue).toBeIn(protect ? "graveyard" : "hand");
      expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", protect ? 0 : 1);
      expectFabPlayer(Dash).toHaveLife(17);
    },
  );
  it("does not prevent the opponent from creating their own token", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [agileWindupRed], deck: 6 },
      { hero: dash, hand: [selfDeterminationBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.pass();
    Dash.activate(selfDeterminationBlue);
    game.untilIdle();
    Bravo.activate(agileWindupRed);
    game.untilIdle();
    expectFabPlayer(Bravo).toHaveTokenCount("agility", 1);
  });
  it("still lets a hit reward the attacker under their own control", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [destructiveDeliberationRed],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [selfDeterminationBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(destructiveDeliberationRed);
    game.toReaction("defender");
    Dash.activate(selfDeterminationBlue);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Bravo).toHaveTokenCount("ponder", 1);
  });
  it("still lets each hero create their own token from a shared effect", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [coaxACommotionRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [selfDeterminationBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(coaxACommotionRed);
    game.toReaction("defender");
    Dash.activate(selfDeterminationBlue);
    game.advanceToDecision(Bravo, "option");
    Bravo.chooseOptions(
      `${coaxACommotionRed.canonicalId}:whenHitsChooseAnyNumberEachHeroCreatesQuicken:eachHeroCreatesQuickenToken`,
    );
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Bravo).toHaveTokenCount("quicken", 1);
    expectFabPlayer(Dash).toHaveTokenCount("quicken", 1);
  });
});
