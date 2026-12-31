import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { sickeningWeaknessBlue } from "./sickening-weakness.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Sickening Weakness (MPA059) AAA", () => {
  it.each([true, false])("affects the defending hero only if infected = %s", (infected) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [prowlRed, sickeningWeaknessBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        life: 20,
        deck: 6,
        hand: [nimblismBlue, nimblismBlue],
        arena: infected ? [fabToken("inertia")] : [],
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(prowlRed);
    Dash.defendWith(nimblismBlue, nimblismBlue);
    game.toReaction("attacker");
    Bravo.must.playReaction(sickeningWeaknessBlue);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(infected ? 19 : 20);
  });
});
