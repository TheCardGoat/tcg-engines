import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "../heroes/bravo.ts";
import { snatchRed } from "../actions/snatch.ts";
import { chumFriendlyFirstMateYellow } from "../actions/chum-friendly-first-mate.ts";
import { brevantCivicProtector } from "../heroes/brevant-civic-protector.ts";
import { bastionOfDuty } from "./bastion-of-duty.ts";

// Bastion of Duty has Protect and Temper. Apply Temper only after a legal defense.
describe("Bastion of Duty (TCC029) AAA", () => {
  it("rejects Protect for an attacked ally and leaves bastionOfDuty in place", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], actionPoints: 1, deck: 6 },
      {
        hero: brevantCivicProtector,
        arena: [chumFriendlyFirstMateYellow],
        weapon2: [bastionOfDuty],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Brevant = game.as(brevantCivicProtector);
    const card = Brevant.findCardInZone("weapon2", bastionOfDuty);
    game.as(bravo).attackWith(snatchRed, {
      target: Brevant.findCardInZone("arena", chumFriendlyFirstMateYellow),
    });
    const rejected = Brevant.expectFailure({ move: "defend", payload: { instanceIds: [card] } });
    expect(rejected.errorCode).toBe("ally_target_no_defend");
    expect(Brevant.zone("weapon2")).toContain(bastionOfDuty.canonicalId);
    expectFabPlayer(Brevant).toHaveTokenCount("might", 0);
    game.helpers.resolveRestOfCombat();
    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(0);
  });

  it("boundary: defends a hero attack with its printed 2{d}", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: brevantCivicProtector, weapon2: [bastionOfDuty], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Brevant = game.as(brevantCivicProtector);
    const eqId = Brevant.findCardInZone("weapon2", bastionOfDuty);

    Bravo.attackWith(snatchRed); // 4{p} at the hero
    Brevant.exec({ move: "defend", payload: { instanceIds: [eqId] } });
    game.helpers.resolveRestOfCombat();

    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(1);
    expectFabPlayer(Brevant).toHaveLife(18);
    expectFabCard(Brevant, bastionOfDuty).toHaveDefenseCounters(-1);
  });

  it("timing: the second Temper counter zeroes its defence and destroys it", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed, snatchRed], actionPoints: 2, deck: 6 },
      { hero: brevantCivicProtector, weapon2: [bastionOfDuty], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Brevant = game.as(brevantCivicProtector);
    const eqId = Brevant.findCardInZone("weapon2", bastionOfDuty);

    Bravo.attackWith(snatchRed);
    Brevant.exec({ move: "defend", payload: { instanceIds: [eqId] } });
    game.helpers.resolveRestOfCombat();
    expectFabCard(Brevant, bastionOfDuty).toHaveDefenseCounters(-1);

    Bravo.attackWith(snatchRed);
    Brevant.exec({ move: "defend", payload: { instanceIds: [eqId] } });
    game.helpers.resolveRestOfCombat();

    expectFabCard(Brevant, bastionOfDuty).toBeIn("graveyard");
    expect(Brevant.zone("weapon2")).not.toContain(bastionOfDuty.canonicalId);
  });
});
