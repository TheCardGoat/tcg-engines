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
import { invokeThemaiRed } from "./invoke-themai.ts";

describe("Invoke Themai", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: dromaiAshArtist,
        hand: [invokeThemaiRed],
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

  it("transforms the material into Themai and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(ash);
    player.play(invokeThemaiRed);
    game.passBoth();

    expectFabCard(player, invokeThemaiRed).toBeIn("arena").toHaveName("Themai").toHavePower(3);
    expectFabCard(player, material).toBeUnder(invokeThemaiRed);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeThemaiRed)).toThrow();

    expectFabCard(player, invokeThemaiRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(2);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeThemaiRed);

    expectFabCard(player, invokeThemaiRed).toBeIn("stack").toHaveName("Invoke Themai");
    expectFabCard(player, ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
