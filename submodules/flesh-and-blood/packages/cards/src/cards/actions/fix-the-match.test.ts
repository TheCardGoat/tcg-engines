import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { tuffnut } from "../heroes/tuffnut.ts";
import { snatchRed } from "./snatch.ts";
import { nimblismBlue } from "./nimblism.ts";
import { fixTheMatchYellow } from "./fix-the-match.ts";

describe("Fix the Match (SUP082) AAA", () => {
  it("clashes twice for two defenders after the attacker fixes the top card", () => {
    const game = FabTestEngine.start(
      {
        hero: tuffnut,
        hand: [fixTheMatchYellow],
        actionPoints: 1,
        deck: [snatchRed, nimblismBlue],
      },
      { hero: dash, hand: [snatchRed, snatchRed], deck: [nimblismBlue] },
      FAB_MANUAL_HARNESS,
    );
    const Tuffnut = game.as(tuffnut);
    Tuffnut.playAttack(fixTheMatchYellow, { stopAt: "on-attack" });
    game.advanceToDecision(Tuffnut, "entity-target");
    Tuffnut.targetRequired(snatchRed);
    game.advanceCombatTo("defend");
    game.as(dash).defendWith([snatchRed, snatchRed]);
    game.untilIdle({ ordering: "listed" });
    expectFabPlayer(Tuffnut).toHaveTokenCount("might", 2);
    expectFabPlayer(game.as(dash)).toHaveTokenCount("might", 0);
  });

  it("awards a single Might to the defending hero when that hero wins", () => {
    const game = FabTestEngine.start(
      {
        hero: tuffnut,
        hand: [fixTheMatchYellow],
        actionPoints: 1,
        deck: [snatchRed, nimblismBlue],
      },
      { hero: dash, hand: [snatchRed], deck: [snatchRed] },
      FAB_MANUAL_HARNESS,
    );
    const Tuffnut = game.as(tuffnut);
    const Dash = game.as(dash);
    Tuffnut.playAttack(fixTheMatchYellow, { stopAt: "on-attack" });
    game.advanceToDecision(Tuffnut, "entity-target");
    Tuffnut.targetRequired(nimblismBlue);
    game.advanceCombatTo("defend");
    Dash.defendWith(snatchRed);
    game.untilIdle();
    expectFabPlayer(Tuffnut).toHaveTokenCount("might", 0);
    expectFabPlayer(Dash).toHaveTokenCount("might", 1);
  });

  it("puts the chosen card on top after one shuffle without revealing it", () => {
    const game = FabTestEngine.start(
      {
        hero: tuffnut,
        hand: [fixTheMatchYellow],
        actionPoints: 1,
        deck: [snatchRed, nimblismBlue],
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Tuffnut = game.as(tuffnut);

    Tuffnut.playAttack(fixTheMatchYellow, { stopAt: "on-attack" });
    game.advanceToDecision(Tuffnut, "entity-target");
    expect(Tuffnut.expectDecision("entity-target").min).toBe(1);
    Tuffnut.targetRequired(snatchRed);
    game.untilIdle();
    expect(Tuffnut.zone("deck")).toEqual([nimblismBlue.canonicalId, snatchRed.canonicalId]);
    expect(game.committedEvents().filter((e) => e.name === "shuffle-zone")).toHaveLength(1);
    expect(game.committedEvents().filter((e) => e.name === "reveal")).toHaveLength(0);
  });

  it("boundary: an undefended attack still hits for printed 3{p}", () => {
    const game = FabTestEngine.start(
      { hero: tuffnut, hand: [fixTheMatchYellow], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Tuffnut = game.as(tuffnut);

    Tuffnut.playAttack(fixTheMatchYellow, { stopAt: "on-attack" });
    game.untilIdle({ entityTargets: "minimum" });
    expect(game.as(dash).life()).toBe(17);
    expect(
      game.committedEvents().filter((e) => e.name === "move-zone" && e.data.reason === "search"),
    ).toHaveLength(1);
  });

  it("timing: cannot be played as an instant during the opponent's combat", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: tuffnut, hand: [fixTheMatchYellow], deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    game.as(dash).playAttack(snatchRed);
    game.toReaction();
    expect(() => game.as(tuffnut).play(fixTheMatchYellow)).toThrow();
    expectFabCard(game.as(tuffnut), fixTheMatchYellow).toBeIn("hand");
  });
});
