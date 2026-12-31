import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectCombat,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { katsu } from "../heroes/katsu.ts";
import { crouchingTiger } from "./crouching-tiger.ts";
import { snatchRed } from "./snatch.ts";
import { toothAndClawRed } from "./tooth-and-claw.ts";

/**
 * Tooth and Claw (MST051) — Mystic Ninja Attack, cost 0, 4{p}.
 *
 * Printed: When this attacks, you may reveal any number of Crouching Tigers
 * from your hand. If you reveal 1 or more, this gets go again. 2 or more,
 * this gets +1{p}. 3 or more, draw a card.
 */

describe("Tooth and Claw (MST051) AAA", () => {
  it.each([0, 1, 2, 3])("applies exactly the thresholds for revealing %i Tigers", (count) => {
    const game = FabTestEngine.start(
      {
        hero: katsu,
        hand: [toothAndClawRed, crouchingTiger, crouchingTiger, crouchingTiger, snatchRed],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Katsu = game.as(katsu);
    Katsu.play(toothAndClawRed);
    const choice = game.advanceToDecision(Katsu, "entity-target");
    expect([choice.min, choice.max]).toEqual([0, 3]);
    const ids = choice.candidates.map((c) => c.instanceId);
    expect(ids).toHaveLength(3);
    game.answerDecision(Katsu.id, { kind: "entity-target", instanceIds: ids.slice(0, count) });
    game.advanceCombatTo("defend");
    expect(
      game
        .committedEvents()
        .filter((e) => e.name === "reveal")
        .map((e) => e.data.object.instanceId),
    ).toEqual(ids.slice(0, count));
    expectCombat(game).toHaveAttackPower(count >= 2 ? 5 : 4);
    if (count) expectCombat(game).toHaveKeyword("go-again");
    else expectCombat(game).notToHaveKeyword("go-again");
    expect(Katsu.zone("hand")).toHaveLength(count === 3 ? 5 : 4);
    game.closeCombat({ optionals: "decline", ordering: "listed" });
    expectFabPlayer(Katsu).toHaveAP(count ? 1 : 0);
    expectFabPlayer(game.as(dash)).toHaveLife(count >= 2 ? 15 : 16);
  });

  it("has no bonus when the hand contains no Crouching Tiger", () => {
    const game = FabTestEngine.start(
      { hero: katsu, hand: [toothAndClawRed, snatchRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Katsu = game.as(katsu);
    Katsu.attackWith(toothAndClawRed);
    expectCombat(game).notToHaveKeyword("go-again");
    expectCombat(game).toHaveAttackPower(4);
    game.closeCombat({ optionals: "decline", ordering: "listed" });
    expectFabPlayer(Katsu).toHaveAP(0);
    expect(Katsu.zone("hand")).toHaveLength(1);
  });

  it("timing: cannot be played as an instant during the opponent's combat", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: katsu, hand: [toothAndClawRed], deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    game.as(dash).playAttack(snatchRed);
    game.toReaction();
    expect(() => game.as(katsu).play(toothAndClawRed)).toThrow();
    expectFabCard(game.as(katsu), toothAndClawRed).toBeIn("hand");
  });
});
