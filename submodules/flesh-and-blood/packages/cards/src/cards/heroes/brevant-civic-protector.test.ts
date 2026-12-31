import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "./bravo.ts";
import { snatchRed } from "../actions/snatch.ts";
import { chumFriendlyFirstMateYellow } from "../actions/chum-friendly-first-mate.ts";
import { bastionOfDuty } from "../equipment/bastion-of-duty.ts";
import { chivalryBlue } from "../blocks/chivalry.ts";
import { brevantCivicProtector } from "./brevant-civic-protector.ts";

// CR 8.3.31. Defending your own hero with Protect does not protect another hero.
describe("Brevant, Civic Protector (TCC027) AAA", () => {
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

  it("boundary: Bastion protects Brevant himself without granting Might", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], actionPoints: 1, deck: 6 },
      {
        hero: brevantCivicProtector,
        weapon2: [bastionOfDuty],
        hand: [],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Brevant = game.as(brevantCivicProtector);

    Bravo.attackWith(snatchRed);
    Brevant.defendWith(bastionOfDuty);
    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(1);
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(Brevant).toHaveTokenCount("might", 0);
  });

  it("Chivalry protects Brevant from hand without granting Might", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: brevantCivicProtector, hand: [chivalryBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Brevant = game.as(brevantCivicProtector);
    game.as(bravo).attackWith(snatchRed);
    Brevant.defendWith(chivalryBlue);
    expect(game.committedEvents().filter((e) => e.name === "protect")).toMatchObject([
      { data: { playerId: Brevant.id, protectedPlayerId: Brevant.id } },
    ]);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Brevant).toHaveTokenCount("might", 0);
    expectFabPlayer(Brevant).toHaveLife(19);
  });
});
