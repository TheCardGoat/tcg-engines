import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { azaleaLoneVigilante } from "./azalea-lone-vigilante.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { prowlRed } from "../actions/prowl.ts";
import { whisperShotRed } from "../actions/whisper-shot.ts";
import { deathDealer } from "../weapons/death-dealer.ts";

describe("Azalea, Lone Vigilante (OBK081) AAA", () => {
  it.each([
    [whisperShotRed, 5, true, true],
    [prowlRed, 4, true, false],
    [woundingBlowRed, 4, false, false],
  ] as const)("loads %s and checks both bonuses independently", (card, power, stealth, arrow) => {
    const game = FabTestEngine.start(
      {
        hero: azaleaLoneVigilante,
        hand: [],
        arsenal: [snatchRed],
        weapon1: [deathDealer],
        actionPoints: 1,
        deck: 6,
        deckTop: [card],
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azaleaLoneVigilante);
    const Dash = game.as(dash);
    Azalea.activate(azaleaLoneVigilante, { entityTargets: "maximum" });
    game.untilIdle();
    expect(Azalea.zone("deck")[0]).toBe(snatchRed.canonicalId);
    expectFabCard(Azalea, azaleaLoneVigilante).toBeTapped();
    expectFabCard(Azalea, card).toBeIn("arsenal").toBeFaceUp();
    if (arrow) expectFabCard(Azalea, card).toHaveKeyword("veil");
    Azalea.playAttack(card, { from: "arsenal" });
    if (arrow) expectCombat(game).toHaveKeyword("veil");
    else expectCombat(game).notToHaveKeyword("veil");
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(20 - power);
    expectFabPlayer(Azalea).toHaveAP(stealth ? 1 : 0);
  });
  it("requires a card in arsenal as a cost", () => {
    const game = FabTestEngine.start(
      { hero: azaleaLoneVigilante, hand: [snatchRed], deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(azaleaLoneVigilante).expectActivationRejected(azaleaLoneVigilante);
  });
});
