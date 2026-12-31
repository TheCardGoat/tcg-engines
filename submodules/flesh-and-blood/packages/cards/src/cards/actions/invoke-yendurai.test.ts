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
import { invokeYenduraiRed } from "./invoke-yendurai.ts";

describe("Invoke Yendurai", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: dromaiAshArtist,
        hand: [invokeYenduraiRed],
        arena: ownMaterial ? [ash] : [],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: ownMaterial ? [] : [ash], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    return { game, player: game.as(dromaiAshArtist) };
  }

  it("transforms the material into Yendurai and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(ash);
    player.play(invokeYenduraiRed);
    game.passBoth();

    expectFabCard(player, invokeYenduraiRed)
      .toBeIn("arena")
      .toHaveName("Yendurai")
      .toHavePower(3)
      .toHaveCounters(1, "endurance");
    expectFabCard(player, material).toBeUnder(invokeYenduraiRed);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeYenduraiRed)).toThrow();

    expectFabCard(player, invokeYenduraiRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(1);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeYenduraiRed);

    expectFabCard(player, invokeYenduraiRed).toBeIn("stack").toHaveName("Invoke Yendurai");
    expectFabCard(player, ash).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
