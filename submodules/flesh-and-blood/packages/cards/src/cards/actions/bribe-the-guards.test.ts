import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { bribeTheGuardsBlue } from "./bribe-the-guards.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Bribe the Guards (MPA017) AAA", () => {
  it("spends a Silver to lower the chosen defender's defense", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [bribeTheGuardsBlue],
        arena: [fabToken("silver")],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [nimblismBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(bribeTheGuardsBlue);
    Dash.defendWith(nimblismBlue);
    game.toReaction("attacker");
    Bravo.activate(bribeTheGuardsBlue);
    Bravo.target(nimblismBlue);
    Bravo.pass();
    Dash.pass();
    expectFabCard(Dash, nimblismBlue).toHaveDefense(1);
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 0);
  });
  it("cannot spend Silver without a defending card", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [bribeTheGuardsBlue],
        arena: [fabToken("silver")],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(bribeTheGuardsBlue);
    game.toReaction("attacker");
    expect(() => Bravo.activate(bribeTheGuardsBlue)).toThrow();
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 1);
  });
});
