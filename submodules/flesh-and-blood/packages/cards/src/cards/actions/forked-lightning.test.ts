import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectWait,
} from "@tcg/flesh-and-blood-engine/testing";
import { nullruneHood } from "../equipment/nullrune-hood.ts";
import { kano } from "../heroes/kano.ts";
import { bravo } from "../heroes/bravo.ts";
import { forkedLightningRed } from "./forked-lightning.ts";

/**
 * Forked Lightning Red (ARC120) — Wizard Action.
 *
 * Printed:
 *   Deal 2 arcane damage to two target heroes. You may target the same
 *   hero twice.
 *
 * Errata Bulletin 5: declare two assignments independently. They form
 * a single damage event for each hero, including a hero targeted twice.
 */
describe("Forked Lightning (ARC120) AAA", () => {
  function start(life = 20, barrier = false) {
    const game = FabTestEngine.start(
      { hero: kano, hand: [forkedLightningRed], resourcePoints: 3, life, actionPoints: 1, deck: 6 },
      {
        hero: bravo,
        hand: [],
        life,
        deck: 6,
        ...(barrier ? { head: [nullruneHood], resourcePoints: 2 } : {}),
      },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);
    const Bravo = game.as(bravo);
    game.playInstance(Kano.id, Kano.ref(forkedLightningRed).instanceId, {}, "explicit");
    return { game, Kano, Bravo };
  }

  it.each(["opponent", "caster", "split"] as const)("assigns both packets to %s", (choice) => {
    const { game, Kano, Bravo } = start();
    Kano.targetRequired(choice === "caster" ? Kano : Bravo);
    Kano.targetRequired(choice === "opponent" ? Bravo : Kano);
    game.untilIdle({ optionals: "throw", entityTargets: "throw" });
    expectFabPlayer(Bravo).toHaveLife(choice === "opponent" ? 16 : choice === "split" ? 18 : 20);
    expectFabPlayer(Kano).toHaveLife(choice === "caster" ? 16 : choice === "split" ? 18 : 20);
    expectWait(game).notToHaveDecision();
    expectFabPlayer(Kano).toHaveResourceCount(0).toHaveAP(0);
    expectFabCard(Kano, forkedLightningRed).toBeIn("graveyard");
  });

  it("offers Arcane Barrier 1 once when the same hero is targeted twice", () => {
    const { game, Kano, Bravo } = start(20, true);
    Kano.targetRequired(Bravo);
    Kano.targetRequired(Bravo);
    game.passBoth();
    const choice = Bravo.expectDecision("option");
    Bravo.chooseOptions(choice.options[0]!.id);
    expectWait(game).notToHaveDecision();
    expectFabPlayer(Bravo).toHaveLife(17).toHaveResourceCount(1);
  });

  it.each([true, false])(
    "CR 4.5.4a is a draw when both heroes reach zero (self first %s)",
    (selfFirst) => {
      const { game, Kano, Bravo } = start(2);
      Kano.targetRequired(selfFirst ? Kano : Bravo);
      Kano.targetRequired(selfFirst ? Bravo : Kano);
      game.untilIdle({ optionals: "throw", entityTargets: "throw" });
      expectFabPlayer(Kano).toHaveLife(0);
      expectFabPlayer(Bravo).toHaveLife(0);
      expect(game.hasGameEnded()).toBe(true);
      expect(game.getGameEndResult()?.winnerId).toBeUndefined();
      expect(game.getGameEndResult()?.reason).toBe("draw");
    },
  );

  it("awards the game to the hero who survived the simultaneous damage after prevention", () => {
    const { game, Kano, Bravo } = start(2, true);
    Kano.targetRequired(Kano);
    Kano.targetRequired(Bravo);
    game.passBoth();
    const choice = Bravo.expectDecision("option");
    Bravo.chooseOptions(choice.options[0]!.id);
    game.untilIdle({ optionals: "throw" });
    expectFabPlayer(Kano).toHaveLife(0);
    expectFabPlayer(Bravo).toHaveLife(1);
    game.assertGameEnded(Bravo);
  });

  it("boundary: the full 3{r} cost is required", () => {
    const game = FabTestEngine.start(
      {
        hero: kano,
        hand: [forkedLightningRed],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);
    const Bravo = game.as(bravo);

    expect(() => Kano.play(forkedLightningRed)).toThrow();
    expectFabPlayer(Kano).toHaveResourceCount(2);
    expectFabPlayer(Bravo).toHaveLife(20);
    expectFabCard(Kano, forkedLightningRed).toBeIn("hand");
  });
});
