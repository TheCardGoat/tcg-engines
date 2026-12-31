import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { prism } from "../heroes/prism.ts";
import { spectralShield } from "../tokens/spectral-shield.ts";
import { invokeSurayaYellow } from "./invoke-suraya.ts";

describe("Invoke Suraya", () => {
  function setup(ownMaterial = true) {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [invokeSurayaYellow],
        arena: ownMaterial ? [spectralShield] : [],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: ownMaterial ? [] : [spectralShield], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    return { game, player: game.as(prism) };
  }

  it("transforms the material into Suraya, Archangel of Knowledge and returns an action point", () => {
    const { game, player } = setup();
    const material = player.ref(spectralShield);
    player.play(invokeSurayaYellow);
    game.passBoth();

    expectFabCard(player, invokeSurayaYellow)
      .toBeIn("arena")
      .toHaveName("Suraya, Archangel of Knowledge")
      .toHavePower(4);
    expectFabCard(player, material).toBeUnder(invokeSurayaYellow);
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(0);
  });

  it("cannot use the opponent's material even with the full cost available", () => {
    const { game, player } = setup(false);
    expect(() => player.play(invokeSurayaYellow)).toThrow();

    expectFabCard(player, invokeSurayaYellow).toBeIn("hand");
    expectFabCard(game.as(dash), spectralShield).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(1).toHaveResourceCount(2);
  });

  it("uses the front face and leaves the material in place until resolution", () => {
    const { player } = setup();
    player.play(invokeSurayaYellow);

    expectFabCard(player, invokeSurayaYellow).toBeIn("stack").toHaveName("Invoke Suraya");
    expectFabCard(player, spectralShield).toBeIn("arena");
    expectFabPlayer(player).toHaveAP(0);
  });
});
