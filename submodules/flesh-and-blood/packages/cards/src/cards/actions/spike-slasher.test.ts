import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { spikeSlasherRed } from "./spike-slasher.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { hissRed } from "../attack-reactions/hiss.ts";
import { hissYellow } from "../attack-reactions/hiss.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Spike Slasher (MPA028) AAA", () => {
  it("discounts each attack reaction on the link", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [spikeSlasherRed, hissRed, hissYellow],
        actionPoints: 1,
        resourcePoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(spikeSlasherRed);
    game.toReaction("attacker");
    Bravo.must.playReaction(hissRed);
    Bravo.must.playReaction(hissYellow);
    game.closeCombat({ ordering: "listed", entityTargets: "maximum" });
    expectFabPlayer(Bravo).toHaveResourceCount(2);
    expectFabPlayer(game.as(dash)).toHaveLife(12);
  });
  it("never discounts a reaction on a different link", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [spikeSlasherRed, prowlRed, hissRed],
        actionPoints: 1,
        resourcePoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(prowlRed);
    game.toReaction("attacker");
    Bravo.must.playReaction(hissRed);
    game.closeCombat();
    expectFabPlayer(Bravo).toHaveResourceCount(0);
  });
});
