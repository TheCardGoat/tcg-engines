import { describe, expect, it } from "vitest";
import { FabTestEngine, expectFabCard, expectFabPlayer } from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { greatLibraryOfSolana } from "./great-library-of-solana.ts";
import { deathmatchArena } from "./deathmatch-arena.ts";
import { ransackAndRazeBlue } from "./ransack-and-raze.ts";

describe("Ransack and Raze (PEN327) AAA", () => {
  it("happy: destroying a cost-2 landmark creates 2 Gold tokens", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [ransackAndRazeBlue],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: [greatLibraryOfSolana], hand: [], deck: 6 },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.play(ransackAndRazeBlue, {
      xValue: 2,
      targetInstanceId: Dash.findCardInZone("arena", greatLibraryOfSolana),
    });

    expectFabCard(Dash, greatLibraryOfSolana).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveTokenCount("gold", 2).toHaveResourceCount(0);
  });

  it("boundary: destroying a cost-0 landmark creates no Gold tokens", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [ransackAndRazeBlue],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: [deathmatchArena], hand: [], deck: 6 },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.play(ransackAndRazeBlue, {
      xValue: 0,
      targetInstanceId: Dash.findCardInZone("arena", deathmatchArena),
    });

    expectFabCard(Dash, deathmatchArena).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveTokenCount("gold", 0).toHaveResourceCount(2);
  });

  it("timing: this has go again after the destroy resolves", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [ransackAndRazeBlue],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: [greatLibraryOfSolana], hand: [], deck: 6 },
    );
    const Bravo = game.as(bravo);

    Bravo.play(ransackAndRazeBlue, {
      xValue: 2,
      targetInstanceId: game.as(dash).findCardInZone("arena", greatLibraryOfSolana),
    });

    expectFabCard(Bravo, ransackAndRazeBlue).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveAP(1);
  });

  it("rejects a cost-two landmark at X=1 and restores the reserved resources", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [ransackAndRazeBlue], resourcePoints: 2, actionPoints: 1, deck: 6 },
      { hero: dash, arena: [greatLibraryOfSolana], deck: 6 },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    expect(() =>
      Bravo.play(ransackAndRazeBlue, {
        xValue: 1,
        targetInstanceId: Dash.findCardInZone("arena", greatLibraryOfSolana),
      }),
    ).toThrow();
    expectFabCard(Dash, greatLibraryOfSolana).toBeIn("arena");
    expectFabCard(Bravo, ransackAndRazeBlue).toBeIn("hand");
    expectFabPlayer(Bravo).toHaveResourceCount(2).toHaveTokenCount("gold", 0).toHaveAP(1);
  });
});
