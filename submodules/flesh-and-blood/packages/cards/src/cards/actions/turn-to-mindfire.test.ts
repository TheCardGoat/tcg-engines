import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { blazeFiremind } from "../heroes/blaze-firemind.ts";
import { aetherAshwing } from "../tokens/aether-ashwing.ts";
import { dash } from "../heroes/dash.ts";
import { turnToMindfireRed } from "./turn-to-mindfire.ts";

describe("Turn to Mindfire (OMN136) AAA", () => {
  it("dealing damage to an ally also enables the optional tap", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [turnToMindfireRed],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], resourcePoints: 0, arena: [aetherAshwing], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Dash = game.as(dash);
    game.playInstance(Blaze.id, Blaze.ref(turnToMindfireRed).instanceId, {}, "explicit");
    Blaze.targetRequired(Dash.ref(aetherAshwing));
    game.untilIdle({ optionals: "accept", entityTargets: "throw" });
    expectFabPlayer(Dash).toHaveLife(20).toHaveTokenCount("aether-ashwing", 0);
    expectFabCard(Blaze, blazeFiremind).toBeTapped();
    expectFabPlayer(Blaze).toHaveTokenCount("ponder", 1);
  });

  it("happy: deals 5 arcane, tapping the hero creates a Ponder token", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [turnToMindfireRed],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);

    Blaze.play(turnToMindfireRed, { target: game.as(dash).id });
    game.passBoth();
    game.helpers.resolveUntilIdle({ optionalBoolean: true });

    expectFabPlayer(game.as(dash)).toHaveLife(15);
    expectFabPlayer(Blaze).toHaveTokenCount("ponder", 1);
    expectFabCard(Blaze, blazeFiremind).toBeTapped();
    expectFabCard(Blaze, turnToMindfireRed).toBeIn("graveyard");
  });

  it("boundary: declining the tap does not create a Ponder token", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [turnToMindfireRed],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);

    Blaze.play(turnToMindfireRed, { target: game.as(dash).id });
    game.passBoth();
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    expectFabPlayer(game.as(dash)).toHaveLife(15);
    expectFabPlayer(Blaze).toHaveTokenCount("ponder", 0);
    expectFabCard(Blaze, blazeFiremind).toBeReady();
  });
});
