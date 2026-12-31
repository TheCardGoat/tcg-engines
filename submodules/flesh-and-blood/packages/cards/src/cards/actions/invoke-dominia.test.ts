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
import { invokeDominiaRed } from "./invoke-dominia.ts";

describe("Invoke Dominia", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: dromaiAshArtist,
        hand: [invokeDominiaRed],
        arena: ownMaterial ? [ash] : [],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: ownMaterial ? [] : [ash], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    return { game, player: game.as(dromaiAshArtist) };
  }

  it("transforms the material into Dominia and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(ash);
    player.play(invokeDominiaRed);
    game.passBoth();

    expectFabCard(player, invokeDominiaRed).toBeIn("arena").toHaveName("Dominia").toHavePower(4);
    expectFabCard(player, material).toBeUnder(invokeDominiaRed);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeDominiaRed)).toThrow();

    expectFabCard(player, invokeDominiaRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(4);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeDominiaRed);

    expectFabCard(player, invokeDominiaRed).toBeIn("stack").toHaveName("Invoke Dominia");
    expectFabCard(player, ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
