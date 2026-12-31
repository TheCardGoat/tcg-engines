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
import { chivalryBlue } from "./chivalry.ts";

// Chivalry has Protect and 3 defense. Only a hero can receive that defense.
describe("Chivalry (TCC048) AAA", () => {
  it("rejects Protect for an attacked ally and leaves chivalryBlue in place", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], actionPoints: 1, deck: 6 },
      {
        hero: brevantCivicProtector,
        arena: [chumFriendlyFirstMateYellow],
        hand: [chivalryBlue],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Brevant = game.as(brevantCivicProtector);
    const card = Brevant.findCardInZone("hand", chivalryBlue);
    game.as(bravo).attackWith(snatchRed, {
      target: Brevant.findCardInZone("arena", chumFriendlyFirstMateYellow),
    });
    const rejected = Brevant.expectFailure({ move: "defend", payload: { instanceIds: [card] } });
    expect(rejected.errorCode).toBe("ally_target_no_defend");
    expect(Brevant.zone("hand")).toContain(chivalryBlue.canonicalId);
    expectFabPlayer(Brevant).toHaveTokenCount("might", 0);
    game.helpers.resolveRestOfCombat();
    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(0);
  });

  it("boundary: a Block card cannot be played", () => {
    const game = FabTestEngine.start(
      { hero: brevantCivicProtector, hand: [chivalryBlue], deck: 6 },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Brevant = game.as(brevantCivicProtector);

    expect(() => Brevant.play(chivalryBlue)).toThrow();
    expectFabCard(Brevant, chivalryBlue).toBeIn("hand");
  });

  it("timing: against a hero attack it is a plain 3{d} hand block — no Might token", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: brevantCivicProtector, hand: [chivalryBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Brevant = game.as(brevantCivicProtector);

    Bravo.attackWith(snatchRed);
    Brevant.defendWith(chivalryBlue);
    game.helpers.resolveRestOfCombat();

    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(1);
    expectFabPlayer(Brevant).toHaveLife(19);
    expectFabPlayer(Brevant).toHaveTokenCount("might", 0);
  });
});
