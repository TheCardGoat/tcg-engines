import { describe, expect, it } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { katsu } from "../heroes/katsu.ts";
import { harmonizedKodachi } from "../weapons/harmonized-kodachi.ts";
import { snatchRed } from "./snatch.ts";
import {
  throwYourselfAtThemRed,
  throwYourselfAtThemYellow,
  throwYourselfAtThemBlue,
} from "./throw-yourself-at-them.ts";

const card = throwYourselfAtThemRed;

describe("Throw Yourself at Them family AAA", () => {
  it.each([throwYourselfAtThemRed, throwYourselfAtThemYellow, throwYourselfAtThemBlue])(
    "can choose an equipped dagger before the defender acts ($canonicalId)",
    (attack) => {
      const game = FabTestEngine.start(
        {
          hero: katsu,
          hand: [attack],
          weapon1: [harmonizedKodachi],
          actionPoints: 1,
          resourcePoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Katsu = game.as(katsu);
      Katsu.play(attack);
      game.advanceToDecision(Katsu, "entity-target");
      Katsu.targetRequired(harmonizedKodachi);
      game.advanceUntil({ stopAt: "defend", optionals: "accept" });
      expectFabPlayer(game.as(dash)).toHaveLife(19);
      expectFabCard(Katsu, harmonizedKodachi).toBeIn("graveyard");
    },
  );

  it("may decline the dagger and still attack for printed power", () => {
    const game = FabTestEngine.start(
      {
        hero: katsu,
        weapon1: [harmonizedKodachi],
        hand: [card],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Katsu = game.as(katsu);

    Katsu.play(card);
    game.advanceToDecision(Katsu, "entity-target");
    Katsu.targetRequired();
    expectCombat(game).toHaveAttackPower(3);
    game.closeCombat({ ordering: "listed" });
    expectFabCard(Katsu, harmonizedKodachi).toBeIn("weapon1");
    expectFabPlayer(game.as(dash)).toHaveLife(17);
    expectFabCard(Katsu, card).toBeIn("graveyard");
  });

  it("boundary: unpaid cost 1 does not play this from hand", () => {
    const game = FabTestEngine.start(
      {
        hero: katsu,
        weapon1: [harmonizedKodachi],
        hand: [card],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Katsu = game.as(katsu);
    expect(() => Katsu.playAttack(card)).toThrow();
    expectFabCard(Katsu, card).toBeIn("hand");
  });

  it("timing: cannot be played as an instant during the opponent's combat", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: katsu, hand: [card], deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    game.as(dash).playAttack(snatchRed);
    game.toReaction();
    expect(() => game.as(katsu).play(card)).toThrow();
    expectFabCard(game.as(katsu), card).toBeIn("hand");
  });
});
