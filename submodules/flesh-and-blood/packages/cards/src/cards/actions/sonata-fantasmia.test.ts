import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
  expectWait,
} from "@tcg/flesh-and-blood-engine/testing";
import { viserai } from "../heroes/viserai.ts";
import { dash } from "../heroes/dash.ts";
import { brutalAssaultBlue } from "../shared/test-recipients.ts";
import { sonataFantasmiaBlue } from "./sonata-fantasmia.ts";

/**
 * Sonata Fantasmia (Blue) (EVO242) — Viserai Specialization, Runeblade Action.
 *
 * Printed: "Create X Runechant tokens. If X is 6 or greater, target hero
 * discards 3 random cards."
 *
 * Mode B (fab-rules): CR 5.1.3a (the variable cost X is declared when playing
 * the card; card-text references to X read that declared value), CR 1.12.2
 * (declaration process), CR 8.6.3 (Runechant token), CR 4.2.2b/9.1.2 (a
 * random discard from hand). Behavior constraints: exactly X Runechants are
 * created under Viserai's control when the action resolves; the discard
 * clause is a separate resolution ability gated on the SAME declared X — it
 * fires only at X ≥ 6, is aimed at a chosen hero, and discards 3 cards at
 * random from that hero's hand; X binds per play.
 *
 * The printed XX costs twice the declared X, including values below the discard threshold.
 */

describe("Sonata Fantasmia (Blue) (EVO242) AAA", () => {
  it("six resources allow X=3 but reject a declaration of six without taking the card", () => {
    const game = FabTestEngine.start(
      { hero: viserai, hand: [sonataFantasmiaBlue], resourcePoints: 6, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [brutalAssaultBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);
    Viserai.exec({
      move: "begin-play",
      payload: { instanceId: Viserai.findCardInZone("hand", sonataFantasmiaBlue) },
    });
    expectWait(game).toHaveNumericRange(0, 3);
    expect(() => game.answerDecision(Viserai.id, { kind: "numeric", value: 6 })).toThrow();
    expectWait(game).toHaveNumericRange(0, 3);
    expectFabPlayer(Viserai).toHaveResourceCount(6);
    expectFabCard(Viserai, sonataFantasmiaBlue).toBeIn("hand");
  });

  it("the chosen hero can be the controller and discards only from their own hand", () => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        hand: [
          sonataFantasmiaBlue,
          brutalAssaultBlue,
          brutalAssaultBlue,
          brutalAssaultBlue,
          brutalAssaultBlue,
        ],
        resourcePoints: 12,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [brutalAssaultBlue, brutalAssaultBlue, brutalAssaultBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);
    const Dash = game.as(dash);
    Viserai.play(sonataFantasmiaBlue, { xValue: 6, target: Viserai.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Viserai)
      .toHaveTokenCount("runechant", 6)
      .toHaveHandCount(1)
      .toHaveResourceCount(0);
    expect(
      Viserai.zone("graveyard").filter((id) => id === brutalAssaultBlue.canonicalId),
    ).toHaveLength(3);
    expectFabPlayer(Dash).toHaveHandCount(3);
  });

  it("happy: X=6 costs 12, creates 6 Runechants and discards all 3 cards", () => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        hand: [sonataFantasmiaBlue],
        resourcePoints: 12,
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        life: 20,
        hand: [brutalAssaultBlue, brutalAssaultBlue, brutalAssaultBlue],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);
    const Dash = game.as(dash);

    Viserai.play(sonataFantasmiaBlue, { xValue: 6, target: Dash.id });
    game.helpers.resolveUntilIdle();

    expectFabPlayer(Viserai).toHaveTokenCount("runechant", 6);
    expectFabPlayer(Viserai).toHaveResourceCount(0);
    expectFabCard(Viserai, sonataFantasmiaBlue).toBeIn("graveyard");
    expectFabPlayer(Dash).toHaveHandCount(0);
    expect(
      Dash.zone("graveyard").filter((id) => id === brutalAssaultBlue.canonicalId),
    ).toHaveLength(3);
  });

  it("boundary: X=5 (just under the threshold) creates 5 Runechants and discards nothing", () => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        hand: [sonataFantasmiaBlue],
        resourcePoints: 10,
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        life: 20,
        hand: [brutalAssaultBlue, brutalAssaultBlue, brutalAssaultBlue],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);
    const Dash = game.as(dash);

    Viserai.play(sonataFantasmiaBlue, { xValue: 5, target: Dash.id });
    game.helpers.resolveUntilIdle();

    expectFabPlayer(Viserai).toHaveTokenCount("runechant", 5).toHaveResourceCount(0);
    expectFabPlayer(Dash).toHaveHandCount(3); // X < 6: the discard never fires
    expectFabCard(Viserai, sonataFantasmiaBlue).toBeIn("graveyard");
  });

  it("timing: two Sonatas in one turn each bind their own X and stack Runechants", () => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        hand: [sonataFantasmiaBlue, sonataFantasmiaBlue],
        resourcePoints: 6,
        actionPoints: 2,
        deck: 6,
      },
      {
        hero: dash,
        life: 20,
        hand: [brutalAssaultBlue, brutalAssaultBlue, brutalAssaultBlue],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);
    const Dash = game.as(dash);

    Viserai.play(sonataFantasmiaBlue, { xValue: 1, target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Viserai).toHaveTokenCount("runechant", 1);

    // The second play declares an independent X=2 — still far under 6. This
    // is the SECOND Runeblade card played this turn and a non-attack action
    // was played before it, so Viserai's printed hero passive adds 1 extra
    // Runechant (ARC076-a1): 1 + (2 + 1) = 4.
    Viserai.play(sonataFantasmiaBlue, { xValue: 2, target: Dash.id });
    game.helpers.resolveUntilIdle();

    expectFabPlayer(Viserai).toHaveTokenCount("runechant", 4);
    expectFabPlayer(Viserai).toHaveResourceCount(0);
    expectFabPlayer(Dash).toHaveHandCount(3);
  });
});
