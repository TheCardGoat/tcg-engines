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
import { invokeNekriaRed } from "./invoke-nekria.ts";

describe("Invoke Nekria", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: dromaiAshArtist,
        hand: [invokeNekriaRed],
        arena: ownMaterial ? [ash] : [],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: ownMaterial ? [] : [ash], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    return { game, player: game.as(dromaiAshArtist) };
  }

  it("transforms the material into Nekria and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(ash);
    player.play(invokeNekriaRed);
    game.passBoth();

    expectFabCard(player, invokeNekriaRed).toBeIn("arena").toHaveName("Nekria").toHavePower(4);
    expectFabCard(player, material).toBeUnder(invokeNekriaRed);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeNekriaRed)).toThrow();

    expectFabCard(player, invokeNekriaRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(3);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeNekriaRed);

    expectFabCard(player, invokeNekriaRed).toBeIn("stack").toHaveName("Invoke Nekria");
    expectFabCard(player, ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
