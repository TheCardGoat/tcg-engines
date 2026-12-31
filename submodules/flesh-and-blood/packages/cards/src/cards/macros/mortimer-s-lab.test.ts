import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectFabToken,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { mortimerSLab } from "./mortimer-s-lab.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { woundingBlowYellow } from "../actions/wounding-blow.ts";
import { woundingBlowBlue } from "../actions/wounding-blow.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Mortimer's Lab (FAB524) AAA", () => {
  it.each([
    [snatchRed, "bloodrot-pox"],
    [woundingBlowYellow, "exertion"],
    [woundingBlowBlue, "inertia"],
  ] as const)("checks the opposing deck's revealed color on the first hit %s", (card, disease) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [woundingBlowRed, prowlRed],
        macros: [mortimerSLab],
        deck: 6,
        actionPoints: 2,
      },
      { hero: dash, hand: [], deck: 6, deckTop: [card], life: 20 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(woundingBlowRed);
    game.closeCombat({ ordering: "listed" });
    expectFabToken(game, disease).toHaveCount(1);
    expectFabCard(Dash, fabToken(disease)).toBeIn("arena");
    Bravo.playAttack(prowlRed);
    game.closeCombat({ ordering: "listed" });
    expectFabToken(game, disease).toHaveCount(1);
    expect(Dash.zone("deck").at(-1)).toBe(card.canonicalId);
  });
});
