import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { brutalAssaultBlue } from "../actions/brutal-assault.ts";
import { dash } from "../heroes/dash.ts";
import { enigma } from "../heroes/enigma.ts";
import { fyendalSSpringTunic } from "../equipment/fyendal-s-spring-tunic.ts";
import { skycrestKeikoi } from "../equipment/skycrest-keikoi.ts";
import { kimonoOfLayeredLessons } from "../equipment/kimono-of-layered-lessons.ts";
import { recedeToMistformBlue } from "./recede-to-mistform.ts";

/**
 * Recede to Mistform (PEN268) — Mystic Instant, cost X.
 *
 * Printed: Choose X equipment with cloaked you have equipped. Turn them face-down.
 *
 * Choose-card scans equipped seats; X=0 is an empty parameter set (CR 1.8.6).
 */

describe("Recede to Mistform (PEN268) AAA", () => {
  it("CR 7.3.2a, an already cloaked item cannot be declared as a defender", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [brutalAssaultBlue], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: enigma, hand: [], chest: [kimonoOfLayeredLessons], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const defender = game.as(enigma);
    game.as(dash).playAttack(brutalAssaultBlue);
    expectFabCard(defender, kimonoOfLayeredLessons).toBeFaceDown();
    defender.expectBlockRejected(kimonoOfLayeredLessons);
    defender.defendWith();
    game.closeCombat();
    expectFabPlayer(defender).toHaveLife(16);
  });

  for (const turnDown of [true, false]) {
    it(`CR 7.5.2, count only public defenders at damage calculation (turn down ${turnDown})`, () => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [brutalAssaultBlue], resourcePoints: 3, actionPoints: 1, deck: 6 },
        {
          hero: enigma,
          hand: [recedeToMistformBlue],
          chest: [{ card: kimonoOfLayeredLessons, state: { faceDown: false } }],
          resourcePoints: 1,
          life: 20,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const defender = game.as(enigma);
      game.as(dash).playAttack(brutalAssaultBlue);
      defender.defendWith(kimonoOfLayeredLessons);
      if (turnDown) {
        game.toReaction("defender");
        defender.play(recedeToMistformBlue, { xValue: 1 });
        expectFabPlayer(defender).toHaveResourceCount(0);
      }
      game.closeCombat({ entityTargets: "maximum", optionals: "decline" });
      if (turnDown) expectFabCard(defender, kimonoOfLayeredLessons).toBeFaceDown();
      else expectFabCard(defender, kimonoOfLayeredLessons).toBeFaceUp();
      expectFabPlayer(defender).toHaveLife(turnDown ? 16 : 17);
    });
  }

  it("happy: X=1 turns a face-up cloaked equipment face-down", () => {
    const game = FabTestEngine.start(
      {
        hero: enigma,
        hand: [recedeToMistformBlue],
        chest: [{ card: kimonoOfLayeredLessons, state: { faceDown: false } }],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Enigma = game.as(enigma);

    Enigma.play(recedeToMistformBlue, { xValue: 1 });
    expectFabPlayer(Enigma).toHaveResourceCount(0);
    game.helpers.resolveUntilIdle({ entityTargets: "maximum" });
    expectFabCard(Enigma, kimonoOfLayeredLessons).toBeIn("chest");
    expectFabCard(Enigma, kimonoOfLayeredLessons).toBeFaceDown();
    expectFabCard(Enigma, recedeToMistformBlue).toBeIn("graveyard");
  });

  it("boundary: X=0 chooses no equipment and the kimono stays face-up", () => {
    const game = FabTestEngine.start(
      {
        hero: enigma,
        hand: [recedeToMistformBlue],
        chest: [{ card: kimonoOfLayeredLessons, state: { faceDown: false } }],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Enigma = game.as(enigma);

    Enigma.play(recedeToMistformBlue, { xValue: 0 });
    game.helpers.resolveUntilIdle({ entityTargets: "maximum" });
    expectFabCard(Enigma, recedeToMistformBlue).toBeIn("graveyard");
    expectFabCard(Enigma, kimonoOfLayeredLessons).toBeFaceUp();
  });

  it("timing: non-cloaked equipment is not a legal choice and stays face-up", () => {
    const game = FabTestEngine.start(
      {
        hero: enigma,
        hand: [recedeToMistformBlue],
        chest: [fyendalSSpringTunic],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Enigma = game.as(enigma);

    Enigma.play(recedeToMistformBlue, { xValue: 1 });
    game.helpers.resolveUntilIdle({ entityTargets: "maximum" });
    expectFabCard(Enigma, fyendalSSpringTunic).toBeIn("chest");
    expectFabCard(Enigma, fyendalSSpringTunic).toBeFaceUp();
  });

  it("paying one selects one of two cloaked cards, with no free second choice", () => {
    const game = FabTestEngine.start(
      {
        hero: enigma,
        hand: [recedeToMistformBlue],
        head: [{ card: skycrestKeikoi, state: { faceDown: false } }],
        chest: [{ card: kimonoOfLayeredLessons, state: { faceDown: false } }],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Enigma = game.as(enigma);
    Enigma.play(recedeToMistformBlue, { xValue: 1 });
    const choice = game.advanceToDecision(Enigma, "entity-target");
    expect(choice.min).toBe(1);
    expect(choice.max).toBe(1);
    expect(choice.candidates).toHaveLength(2);
    Enigma.target(skycrestKeikoi);
    game.helpers.resolveUntilIdle();
    expectFabCard(Enigma, skycrestKeikoi).toBeFaceDown();
    expectFabCard(Enigma, kimonoOfLayeredLessons).toBeFaceUp();
    expectFabPlayer(Enigma).toHaveResourceCount(1);
  });
});
