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
import { invokeTomeltaiRed } from "./invoke-tomeltai.ts";

describe("Invoke Tomeltai", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: dromaiAshArtist,
        hand: [invokeTomeltaiRed],
        arena: ownMaterial ? [ash] : [],
        resourcePoints: 5,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: ownMaterial ? [] : [ash], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    return { game, player: game.as(dromaiAshArtist) };
  }

  it("transforms the material into Tomeltai and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(ash);
    player.play(invokeTomeltaiRed);
    game.passBoth();

    expectFabCard(player, invokeTomeltaiRed).toBeIn("arena").toHaveName("Tomeltai").toHavePower(5);
    expectFabCard(player, material).toBeUnder(invokeTomeltaiRed);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeTomeltaiRed)).toThrow();

    expectFabCard(player, invokeTomeltaiRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(5);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeTomeltaiRed);

    expectFabCard(player, invokeTomeltaiRed).toBeIn("stack").toHaveName("Invoke Tomeltai");
    expectFabCard(player, ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
