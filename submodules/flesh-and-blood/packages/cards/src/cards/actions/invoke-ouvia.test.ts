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
import { invokeOuviaRed } from "./invoke-ouvia.ts";

describe("Invoke Ouvia", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: dromaiAshArtist,
        hand: [invokeOuviaRed],
        arena: ownMaterial ? [ash] : [],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: ownMaterial ? [] : [ash], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    return { game, player: game.as(dromaiAshArtist) };
  }

  it("transforms the material into Ouvia and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(ash);
    player.play(invokeOuviaRed);
    game.passBoth();

    expectFabCard(player, invokeOuviaRed).toBeIn("arena").toHaveName("Ouvia").toHavePower(1);
    expectFabCard(player, material).toBeUnder(invokeOuviaRed);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeOuviaRed)).toThrow();

    expectFabCard(player, invokeOuviaRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(2);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeOuviaRed);

    expectFabCard(player, invokeOuviaRed).toBeIn("stack").toHaveName("Invoke Ouvia");
    expectFabCard(player, ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
