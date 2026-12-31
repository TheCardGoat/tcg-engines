import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { vyleCatalystOfCollapse } from "./vyle-catalyst-of-collapse.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { deathDealer } from "../weapons/death-dealer.ts";
import { whisperShotRed } from "../actions/whisper-shot.ts";

describe("Vyle, Catalyst of Collapse (GEM220) AAA", () => {
  it("both heroes load the top card face up and Vyle's arrow gets +1", () => {
    const game = FabTestEngine.start(
      {
        hero: vyleCatalystOfCollapse,
        hand: [],
        weapon1: [deathDealer],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
        deckTop: [whisperShotRed],
      },
      { hero: dash, hand: [], deck: 6, deckTop: [snatchRed], life: 20 },
      FAB_MANUAL_HARNESS,
    );
    const Vyle = game.as(vyleCatalystOfCollapse);
    const Dash = game.as(dash);
    Vyle.activate(vyleCatalystOfCollapse);
    game.untilIdle();
    expectFabCard(Vyle, vyleCatalystOfCollapse).toBeTapped();
    expectFabPlayer(Vyle).toHaveResourceCount(0);
    expectFabCard(Dash, snatchRed).toBeIn("arsenal").toBeFaceUp();
    expectFabCard(Vyle, whisperShotRed).toBeIn("arsenal").toBeFaceUp();
    Vyle.playAttack(whisperShotRed, { from: "arsenal" });
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(15);
  });
  it("a face-down card occupies the opponent's arsenal without granting an arrow bonus", () => {
    const game = FabTestEngine.start(
      {
        hero: vyleCatalystOfCollapse,
        hand: [],
        weapon1: [deathDealer],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
        deckTop: [whisperShotRed],
      },
      {
        hero: dash,
        hand: [],
        arsenal: [{ card: snatchRed, state: { faceDown: true } }],
        deck: 6,
        deckTop: [nimblismBlue],
        life: 20,
      },
      FAB_MANUAL_HARNESS,
    );
    const Vyle = game.as(vyleCatalystOfCollapse);
    const Dash = game.as(dash);
    Vyle.activate(vyleCatalystOfCollapse);
    game.untilIdle();
    expect(Dash.zone("arsenal")).toHaveLength(1);
    expect(Dash.zone("deck").at(-1)).toBe(nimblismBlue.canonicalId);
    Vyle.playAttack(whisperShotRed, { from: "arsenal" });
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(16);
  });
  it("cannot load a card on the opponent's turn", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      { hero: vyleCatalystOfCollapse, hand: [], resourcePoints: 2, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(dash).pass();
    game.as(vyleCatalystOfCollapse).expectActivationRejected(vyleCatalystOfCollapse);
  });
});
