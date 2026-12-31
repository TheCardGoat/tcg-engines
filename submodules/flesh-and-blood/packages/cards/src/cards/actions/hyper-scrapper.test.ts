import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  expectWait,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { hyperDriverRed, hyperDriverYellow, hyperDriverBlue } from "./hyper-driver.ts";
import { tekloPounderBlue } from "./teklo-pounder.ts";
import { snatchRed } from "./snatch.ts";
import { hyperScrapperBlue } from "./hyper-scrapper.ts";

// Bright Lights release notes, EVO100. Choose X on play, then apply both
// bonuses on attack. Only the items paid for this play qualify.
describe("Hyper Scrapper (EVO100) AAA", () => {
  it("happy: choose distinct items, keep the others and get +X only on attack", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [hyperScrapperBlue],
        graveyard: [hyperDriverRed, snatchRed, hyperDriverYellow, tekloPounderBlue],
        resourcePoints: 6,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, graveyard: [hyperDriverBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.exec({
      move: "begin-play",
      payload: { instanceId: Dash.findCardInZone("hand", hyperScrapperBlue) },
    });
    expectWait(game).toHaveNumericRange(0, 3);
    expect(() => game.answerDecision(Dash.id, { kind: "numeric", value: 4 })).toThrow();
    game.answerDecision(Dash.id, { kind: "numeric", value: 2 });
    const choice = game.advanceToDecision(Dash, "entity-target");
    const id = Dash.findCardInZone("graveyard", hyperDriverRed);
    expect(choice.candidates).toHaveLength(3);
    expect(() =>
      game.answerDecision(Dash.id, { kind: "entity-target", instanceIds: [id, id] }),
    ).toThrow();
    Dash.target(hyperDriverYellow, tekloPounderBlue);
    expectFabCard(Dash, hyperDriverRed).toBeIn("graveyard");
    expectFabCard(Dash, snatchRed).toBeIn("graveyard");
    expectFabCard(Dash, hyperDriverYellow).toBeIn("banished");
    expectFabCard(Dash, tekloPounderBlue).toBeIn("banished");
    expectFabCard(game.as(bravo), hyperDriverBlue).toBeIn("graveyard");
    expectFabPlayer(Dash).toHaveResourceCount(4);
    game.advanceUntil({ stopAt: "defend" });
    expectCombat(game).toHaveAttackPower(4);
    expectCombat(game).notToHaveKeyword("go-again");
  });

  it("boundary: permits X=0 with an empty graveyard", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [hyperScrapperBlue], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: bravo, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.exec({
      move: "begin-play",
      payload: { instanceId: Dash.findCardInZone("hand", hyperScrapperBlue) },
    });
    expectWait(game).toHaveNumericRange(0, 0);
    game.answerDecision(Dash.id, { kind: "numeric", value: 0 });
    game.advanceUntil({ stopAt: "defend" });
    expectCombat(game).toHaveAttackPower(2);
    expectCombat(game).notToHaveKeyword("go-again");
    expectFabPlayer(Dash).toHaveResourceCount(3);
  });

  it("timing: three Hyper Drivers pay first, then the attack gains six resources and go again", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [hyperScrapperBlue],
        graveyard: [hyperDriverRed, hyperDriverBlue, hyperDriverYellow],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.exec({
      move: "begin-play",
      payload: { instanceId: Dash.findCardInZone("hand", hyperScrapperBlue) },
    });
    game.answerDecision(Dash.id, { kind: "numeric", value: 3 });
    expectFabPlayer(Dash).toHaveResourceCount(0);
    expect(Dash.zone("banished")).toHaveLength(3);
    expectFabCard(Dash, hyperScrapperBlue).toBeIn("stack");
    game.advanceUntil({ stopAt: "defend" });
    expectCombat(game).toHaveAttackPower(5);
    expectCombat(game).toHaveKeyword("go-again");
    expectFabPlayer(Dash).toHaveResourceCount(6);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveAP(1);
  });

  it("three items with only two Hyper Drivers do not grant the threshold bonuses", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [hyperScrapperBlue],
        graveyard: [hyperDriverRed, hyperDriverBlue, tekloPounderBlue],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.playAttack(hyperScrapperBlue, { xValue: 3, stopAt: "on-attack" });
    game.advanceUntil({ stopAt: "defend" });
    expectCombat(game).toHaveAttackPower(5);
    expectCombat(game).notToHaveKeyword("go-again");
    expectFabPlayer(Dash).toHaveResourceCount(0);
  });
});
