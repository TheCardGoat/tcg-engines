import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { dromaiAshArtist } from "../heroes/dromai-ash-artist.ts";
import { ash } from "../tokens/ash.ts";
import { invokeDraconaOptimaiRed } from "./invoke-dracona-optimai.ts";

describe("Invoke Dracona Optimai", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: dromaiAshArtist,
        hand: [invokeDraconaOptimaiRed],
        arena: ownMaterial ? [ash] : [],
        resourcePoints: 6,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: ownMaterial ? [] : [ash], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    return { game, player: game.as(dromaiAshArtist) };
  }

  it("transforms the material into Dracona Optimai and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(ash);
    player.play(invokeDraconaOptimaiRed);
    game.passBoth();

    expectFabCard(player, invokeDraconaOptimaiRed)
      .toBeIn("arena")
      .toHaveName("Dracona Optimai")
      .toHavePower(6);
    expectFabCard(player, material).toBeUnder(invokeDraconaOptimaiRed);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeDraconaOptimaiRed)).toThrow();

    expectFabCard(player, invokeDraconaOptimaiRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(6);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeDraconaOptimaiRed);

    expectFabCard(player, invokeDraconaOptimaiRed)
      .toBeIn("stack")
      .toHaveName("Invoke Dracona Optimai");
    expectFabCard(player, ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
