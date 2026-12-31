import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { exertion } from "./exertion.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { nimblismRed } from "../actions/nimblism.ts";

describe("Exertion (FAB534) AAA", () => {
  it("takes a life on each hand play, then leaves at the start of its controller’s end phase", () => {
    const game = FabTestEngine.start(
      {
        hero: arakni,
        life: 18,
        hand: [nimblismBlue, nimblismRed],
        arena: [exertion],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    Arakni.play(nimblismBlue);
    game.untilIdle();
    expectFabPlayer(Arakni).toHaveLife(17);
    Arakni.play(nimblismRed);
    game.untilIdle();
    expectFabPlayer(Arakni).toHaveLife(16);
    Arakni.endTurn();
    game.untilIdle();
    expect(Arakni.zone("arena")).not.toContain(exertion.canonicalId);
  });
  it("does not trigger on an arsenal play or on an opponent's hand play", () => {
    const game = FabTestEngine.start(
      {
        hero: arakni,
        life: 18,
        hand: [nimblismRed],
        arsenal: [nimblismBlue],
        arena: [exertion],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 18, arena: [exertion], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    Arakni.play(nimblismBlue, { from: "arsenal" });
    game.untilIdle();
    expectFabPlayer(Arakni).toHaveLife(18);
    Arakni.play(nimblismRed);
    game.untilIdle();
    expectFabPlayer(Arakni).toHaveLife(17);
    expectFabPlayer(game.as(dash)).toHaveLife(18);
  });
});
