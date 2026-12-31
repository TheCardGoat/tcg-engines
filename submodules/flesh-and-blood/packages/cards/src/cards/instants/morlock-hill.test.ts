import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { blazeFiremind } from "../heroes/blaze-firemind.ts";
import { volticBoltRed, volticBoltBlue } from "../actions/voltic-bolt.ts";
import { blessingOfSerenityRed } from "./blessing-of-serenity.ts";
import { vambraceOfDetermination } from "../equipment/vambrace-of-determination.ts";
import { snatchRed } from "../actions/snatch.ts";
import { boltyn } from "../heroes/boltyn.ts";
import { minervaThemis } from "../mentors/minerva-themis.ts";
import { morlockHillBlue } from "./morlock-hill.ts";

// DTD209. The damage test uses current life after earlier events. The
// payment is optional and is made only when the lethal hit would land.
describe("Morlock Hill (DTD209) AAA", () => {
  function setup(life: number, from: "hand" | "arsenal" | "none" = "hand") {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [volticBoltBlue, volticBoltRed, volticBoltRed],
        resourcePoints: 6,
        actionPoints: 3,
        deck: 6,
      },
      {
        hero: boltyn,
        life,
        hand:
          from === "hand"
            ? [morlockHillBlue, snatchRed, minervaThemis]
            : [morlockHillBlue, snatchRed],
        arsenal: from === "arsenal" ? [minervaThemis] : [snatchRed],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Boltyn = game.as(boltyn);
    function protect() {
      Blaze.pass();
      Boltyn.play(morlockHillBlue);
      game.passBoth();
      expectFabCard(Boltyn, morlockHillBlue).toBeIn("graveyard");
      expectFabPlayer(Boltyn).toHaveLife(life);
    }
    function pay() {
      const offer = Boltyn.expectDecision("option");
      expect(offer.min).toBe(0);
      Boltyn.chooseOptions(offer.options[0]!.id);
      expect(Boltyn.expectDecision("entity-target").candidates).toHaveLength(1);
      Boltyn.targetRequired(minervaThemis);
      game.untilIdle();
      expectFabCard(Boltyn, minervaThemis).toBeBanished();
      game.assertGameInProgress();
    }
    return { game, Blaze, Boltyn, protect, pay };
  }

  it.each([
    { from: "hand" as const, life: 5 },
    { from: "arsenal" as const, life: 3 },
  ])("banishes Minerva in $from at lethal damage ($life life), never at cast", ({ from, life }) => {
    const { game, Blaze, Boltyn, protect, pay } = setup(life, from);
    Blaze.play(volticBoltRed, { target: Boltyn.id });
    protect();
    expectFabCard(Boltyn, minervaThemis).toBeIn(from);
    game.passBoth();
    pay();
    expectFabPlayer(Boltyn).toHaveLife(life);
    expect(Boltyn.zone("hand")).toContain(snatchRed.canonicalId);
  });

  it("selects just the chosen Minerva and cannot prevent a second lethal hit", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [volticBoltBlue, volticBoltRed],
        resourcePoints: 4,
        actionPoints: 2,
        deck: 6,
      },
      {
        hero: boltyn,
        life: 3,
        hand: [morlockHillBlue, minervaThemis],
        arsenal: [minervaThemis],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Boltyn = game.as(boltyn);
    Blaze.play(volticBoltBlue, { target: Boltyn.id });
    Blaze.pass();
    Boltyn.play(morlockHillBlue);
    game.passBoth();
    game.passBoth();
    const offer = Boltyn.expectDecision("option");
    Boltyn.chooseOptions(offer.options[0]!.id);
    expect(Boltyn.expectDecision("entity-target").candidates).toHaveLength(2);
    Boltyn.targetRequired(Boltyn.cardsIn("arsenal", minervaThemis)[0]!);
    game.untilIdle();
    expectFabPlayer(Boltyn).toHaveLife(3);
    expect(Boltyn.zone("arsenal")).toHaveLength(0);
    expect(Boltyn.zone("hand")).toEqual([minervaThemis.canonicalId]);
    expect(Boltyn.zone("banished")).toEqual([minervaThemis.canonicalId]);
    Blaze.play(volticBoltRed, { target: Boltyn.id });
    game.passBoth();
    game.assertGameEnded(Blaze);
  });

  it("uses life at damage time and waits through a non-lethal packet", () => {
    const { game, Blaze, Boltyn, protect, pay } = setup(8);
    Blaze.play(volticBoltBlue, { target: Boltyn.id });
    protect();
    game.passBoth();
    expectFabPlayer(Boltyn).toHaveLife(5);
    expectFabCard(Boltyn, minervaThemis).toBeIn("hand");
    Blaze.play(volticBoltRed, { target: Boltyn.id });
    game.passBoth();
    pay();
    expectFabPlayer(Boltyn).toHaveLife(5);
  });

  it("lets a player decline even if Minerva is available", () => {
    const { game, Blaze, Boltyn, protect } = setup(5);
    Blaze.play(volticBoltRed, { target: Boltyn.id });
    protect();
    game.passBoth();
    Boltyn.expectDecision("option");
    Boltyn.chooseOptions();
    game.assertGameEnded(Blaze);
    expectFabCard(Boltyn, minervaThemis).toBeIn("hand");
  });

  it("Vambrace reduces Morlock Hill by one after Minerva is paid", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [snatchRed],
        arms: [vambraceOfDetermination],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: boltyn, life: 4, hand: [morlockHillBlue, minervaThemis], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Boltyn = game.as(boltyn);
    Blaze.attackWith(snatchRed);
    game.advanceCombatTo("reaction");
    Blaze.activate(vambraceOfDetermination);
    game.passBoth();
    Blaze.pass();
    Boltyn.play(morlockHillBlue);
    const offer = game.advanceToDecision(Boltyn, "option");
    Boltyn.chooseOptions(offer.options[0]!.id);
    Boltyn.targetRequired(minervaThemis);
    game.untilIdle();
    expectFabCard(Boltyn, minervaThemis).toBeBanished();
    expectFabPlayer(Boltyn).toHaveLife(3);
    expectFabPlayer(Blaze).toHaveResourceCount(0);
  });

  it("if another prevention makes the damage non-lethal, Minerva is not spent", () => {
    const game = FabTestEngine.start(
      { hero: blazeFiremind, hand: [snatchRed], actionPoints: 1, deck: 6 },
      {
        hero: boltyn,
        life: 4,
        hand: [morlockHillBlue, minervaThemis, blessingOfSerenityRed],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Boltyn = game.as(boltyn);
    Blaze.attackWith(snatchRed);
    game.advanceCombatTo("reaction");
    Blaze.pass();
    Boltyn.play(blessingOfSerenityRed);
    game.passBoth();
    Blaze.pass();
    Boltyn.play(morlockHillBlue);
    game.untilIdle({ optionals: "accept", ordering: "listed", entityTargets: "minimum" });
    expectFabCard(Boltyn, minervaThemis).toBeIn("hand");
    expectFabPlayer(Boltyn).toHaveLife(3);
  });

  it("cannot use an unrelated hand or arsenal card in place of Minerva", () => {
    const { game, Blaze, Boltyn, protect } = setup(5, "none");
    Blaze.play(volticBoltRed, { target: Boltyn.id });
    protect();
    game.passBoth();
    game.assertGameEnded(Blaze);
    expect(Boltyn.zone("banished")).toHaveLength(0);
  });
});
