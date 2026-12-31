import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { frostbite } from "../tokens/frostbite.ts";
import { dash } from "../heroes/dash.ts";
import { weaveIceRed } from "./weave-ice.ts";
import { iyslander } from "../heroes/iyslander.ts";
import { iceEternalBlue } from "./ice-eternal.ts";

/**
 * Ice Eternal (UPR109) — Elemental Wizard Action, Iyslander Specialization,
 * Ice Fusion.
 *
 * Printed: "Create X Frostbite tokens under target hero's control. Then, if
 * Ice Eternal was fused, deal arcane damage to that hero equal to the number
 * of Frostbites they control."
 *
 * Printed XX costs twice the value of X. Fusion reveal stays in hand (CR 8.3.17).
 */

describe("Ice Eternal (UPR109) AAA", () => {
  it("fused X=2 counts both new Frostbites and the one already controlled", () => {
    const game = FabTestEngine.start(
      {
        hero: iyslander,
        hand: [iceEternalBlue, weaveIceRed],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: [frostbite], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Iyslander = game.as(iyslander);
    const Dash = game.as(dash);

    Iyslander.play(iceEternalBlue, {
      xValue: 2,
      target: Dash.id,
      fuse: true,
      fuseCards: [weaveIceRed],
    });
    expectFabPlayer(Iyslander).toHaveResourceCount(0);
    game.untilIdle({ optionals: "decline", entityTargets: "minimum" });

    expectFabCard(Iyslander, weaveIceRed).toBeIn("hand");
    expectFabPlayer(Iyslander).toHaveTokenCount("frostbite", 0);
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 3);
    expectFabPlayer(Dash).toHaveLife(17);
  });

  it("fused X=0 still deals arcane for the hero's existing Frostbite", () => {
    const game = FabTestEngine.start(
      { hero: iyslander, hand: [iceEternalBlue, weaveIceRed], actionPoints: 1, deck: 6 },
      { hero: dash, arena: [frostbite], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Iyslander = game.as(iyslander);
    const Dash = game.as(dash);
    Iyslander.play(iceEternalBlue, {
      xValue: 0,
      target: Dash.id,
      fuse: true,
      fuseCards: [weaveIceRed],
    });
    game.untilIdle({ optionals: "decline" });
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 1);
    expectFabPlayer(Dash).toHaveLife(19);
  });

  it("boundary: unfused X=2 creates Frostbites and omits the fused arcane rider", () => {
    const game = FabTestEngine.start(
      {
        hero: iyslander,
        hand: [iceEternalBlue],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Iyslander = game.as(iyslander);
    const Dash = game.as(dash);

    Iyslander.play(iceEternalBlue, { xValue: 2, target: Dash.id });
    expectFabPlayer(Iyslander).toHaveResourceCount(0);
    game.untilIdle({ optionals: "decline", entityTargets: "minimum" });

    expectFabPlayer(Iyslander).toHaveTokenCount("frostbite", 0);
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 2);
    expectFabPlayer(Dash).toHaveLife(20);
    expectFabCard(Iyslander, iceEternalBlue).toBeIn("graveyard");
  });

  it("when targeting yourself, both the tokens and the damage go to you", () => {
    const game = FabTestEngine.start(
      {
        hero: iyslander,
        life: 19,
        hand: [iceEternalBlue, weaveIceRed],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Iyslander = game.as(iyslander);
    const Dash = game.as(dash);

    Iyslander.play(iceEternalBlue, {
      xValue: 2,
      target: Iyslander.id,
      fuse: true,
      fuseCards: [weaveIceRed],
    });
    expectFabPlayer(Iyslander).toHaveResourceCount(0);
    game.untilIdle({ optionals: "decline", entityTargets: "minimum" });

    expect(game.combat()).toBeNull();
    expectFabPlayer(Dash).toHaveLife(20);
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 0);
    expectFabPlayer(Iyslander).toHaveTokenCount("frostbite", 2);
    expectFabPlayer(Iyslander).toHaveLife(17);
    expectFabCard(Iyslander, iceEternalBlue).toBeIn("graveyard");
  });
});
