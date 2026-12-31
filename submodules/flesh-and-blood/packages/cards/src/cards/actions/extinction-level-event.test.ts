import { describe, it, expect } from "vitest";
import {
  expectWinner,
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectFabToken,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { extinctionLevelEventRed } from "./extinction-level-event.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";

describe("Extinction Level Event (OBK027) AAA", () => {
  it("names an eligible disease and suppresses only that disease under either hero's control", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [extinctionLevelEventRed],
        actionPoints: 1,
        arena: [fabToken("bloodrot-pox")],
        deck: 6,
        life: 20,
        intellect: 0,
      },
      {
        hero: dash,
        hand: [],
        arena: [fabToken("bloodrot-pox"), fabToken("frailty")],
        deck: 6,
        life: 20,
        intellect: 0,
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(extinctionLevelEventRed);
    game.advanceToDecision(Bravo, "effect-resolution");
    expect(() => Bravo.choose("Bravo")).toThrow();
    Bravo.choose("Bloodrot Pox");
    game.untilIdle();
    expectFabCard(Bravo, extinctionLevelEventRed).toBeIn("arena");
    Bravo.endTurn();
    game.untilIdle({ optionals: "decline", ordering: "listed" });
    Dash.endTurn();
    game.untilIdle({ optionals: "decline", ordering: "listed" });
    expectFabToken(game, "bloodrot-pox").toHaveCount(2);
    expectFabToken(game, "frailty").toHaveCount(0);
    expectFabPlayer(Bravo).toHaveLife(20);
    expectFabPlayer(Dash).toHaveLife(20);
  });
  it.each([32, 33])("checks %i disease tokens at the start of the controller's turn", (count) => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6, intellect: 0 },
      {
        hero: bravo,
        hand: [],
        deck: 6,
        intellect: 0,
        arena: [
          extinctionLevelEventRed,
          ...Array.from({ length: count }, () => fabToken("bloodrot-pox")),
          fabToken("silver"),
        ],
      },
      FAB_MANUAL_HARNESS,
    );
    game.as(dash).endTurn();
    game.untilIdle({ ordering: "listed" });
    if (count === 33) expectWinner(game, bravo);
    else game.assertGameInProgress();
  });
});
