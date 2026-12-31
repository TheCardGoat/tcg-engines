import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabPlayer,
  expectWait,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "./snatch.ts";
import { briar } from "../heroes/briar.ts";
import { weaveEarthRed } from "./weave-earth.ts";
import { brambleSparkRed, brambleSparkYellow, brambleSparkBlue } from "./bramble-spark.ts";

/**
 * Bramble Spark, Red (ELE085) — Elemental Runeblade Action, cost 0, pitch 1, 2{d}.
 * Printed: 'The next attack action card you play this turn gains "When you
 * attack with this, deal 1 arcane damage to target hero."\nIf Bramble Spark
 * was fused, the next attack action card you play this turn gains +3{p}.\nGo again'
 *
 * fab-rules Mode B handoff:
 *   citations: CR 8.3.17 (Earth fusion optional cost), CR 5.3 (resolution),
 *     CR 4.4.4 ("this turn" expiry), CR 1.11.3b (pronoun resolution),
 *     CR 5.1.3a (go again refund).
 *   behaviorConstraints:
 *     - a2 floats an unconditional "next attack action card this turn" latch
 *       granting the on-attack arcane rider (fusion-independent).
 *     - a3 floats the fusion-conditional +3{p} latch on the same next
 *       attack; both latches expire at turn end.
 *
 * CR 6.6.1 and 7.2.3. The granted ability observes its own attack.
 * The player chooses a hero before defenders are declared.
 */

describe("Bramble Spark family AAA", () => {
  it.each([
    { card: brambleSparkRed, expected: 7 },
    { card: brambleSparkYellow, expected: 6 },
    { card: brambleSparkBlue, expected: 5 },
  ])("$card.slug adds the fusion bonus to the next attack action", ({ card, expected }) => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [card, weaveEarthRed, snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 4,
      },
      { hero: dash, hand: [], life: 20, deck: 4 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);

    // Earth Fusion paid by revealing Weave Earth (stays in hand, CR 8.3.17);
    // the printed go again refunds the action point.
    Briar.play(card, { fuse: true, fuseCards: [weaveEarthRed] });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Briar).toHaveAP(1);

    Briar.playAttack(snatchRed, { stopAt: "on-attack" });
    expectWait(game).toHaveTargetRange(1, 1);
    Briar.targetRequired(Dash);
    game.advanceUntil({ stopAt: "defend", optionals: "decline" });
    expectFabPlayer(Dash).toHaveLife(19);
    expectCombat(game).toBeAtStep("defend").toHaveAttackPower(expected);
    // Snatch's own damage trigger and Briar's Embodiment of Earth passive
    // queue simultaneously at combat close — preserve listed order.
    game.closeCombat({ ordering: "listed" });

    expectFabPlayer(Dash).toHaveLife(19 - expected);
  });

  it("unfused, the arcane effect can target the attacker without a power bonus", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [brambleSparkRed, snatchRed],
        life: 20,
        resourcePoints: 1,
        actionPoints: 1,
        deck: 4,
      },
      { hero: dash, hand: [], life: 20, deck: 4 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);

    Briar.play(brambleSparkRed);
    game.helpers.resolveUntilIdle();
    Briar.playAttack(snatchRed, { stopAt: "on-attack" });
    expectWait(game).toHaveTargetRange(1, 1);
    Briar.targetRequired(Briar);
    game.advanceUntil({ stopAt: "defend", optionals: "decline" });
    expectFabPlayer(Briar).toHaveLife(19);
    expectFabPlayer(Dash).toHaveLife(20);
    expectCombat(game).toBeAtStep("defend").toHaveAttackPower(4);
    game.closeCombat({ ordering: "listed" });

    expectFabPlayer(Dash).toHaveLife(16);
    expectWait(game).notToHaveDecision();
  });

  it("turn end removes both the fusion bonus and the arcane effect", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [brambleSparkRed, weaveEarthRed, snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 4,
      },
      { hero: dash, hand: [], life: 20, deck: 4 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);

    // Fused Bramble Spark resolves, but no attack is declared this turn.
    Briar.play(brambleSparkRed, { fuse: true, fuseCards: [weaveEarthRed] });
    game.helpers.resolveUntilIdle();
    Briar.endTurn();
    game.helpers.resolveUntilIdle({ optionalBoolean: false });
    Dash.endTurn();
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    // "This turn" has rolled over (CR 4.4.4): the +3{p} latch died with
    // the turn — Snatch attacks at its printed 4{p}.
    Briar.attackWith(snatchRed);
    expectCombat(game).toBeAtStep("defend").toHaveAttackPower(4);
    game.closeCombat({ ordering: "listed" });

    expectFabPlayer(Dash).toHaveLife(16);
  });
});
