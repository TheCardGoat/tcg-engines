import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { sickeningExhaustionBlue } from "./sickening-exhaustion.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Sickening Exhaustion (MPA057) AAA", () => {
  it.each([true, false])("affects the defending hero only if infected = %s", (infected) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [prowlRed, sickeningExhaustionBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
        arsenal: [snatchRed],
      },
      {
        hero: dash,
        life: 20,
        deck: 6,
        hand: [],
        arsenal: [nimblismBlue],
        arena: infected ? [fabToken("inertia")] : [],
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(prowlRed);

    game.toReaction("attacker");
    Bravo.must.playReaction(sickeningExhaustionBlue);
    game.closeCombat({ ordering: "listed" });
    if (infected) expect(Dash.zone("deck")[0]).toBe(nimblismBlue.canonicalId);
    else expectFabCard(Dash, nimblismBlue).toBeIn("arsenal");
    expectFabCard(Bravo, snatchRed).toBeIn("arsenal");
  });
});
