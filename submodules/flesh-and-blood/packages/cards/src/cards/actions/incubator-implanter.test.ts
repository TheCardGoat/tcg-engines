import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectFabToken,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { incubatorImplanterRed } from "./incubator-implanter.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { deathDealer } from "../weapons/death-dealer.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Incubator Implanter (OBK177) AAA", () => {
  it.each([
    [true, false],
    [false, false],
    [true, true],
  ] as const)(
    "repeats only after a hit on an infected hero, infected %s blocked %s",
    (infected, blocked) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [],
          arsenal: [incubatorImplanterRed],
          weapon1: [deathDealer],
          deck: 6,
          actionPoints: 1,
          resourcePoints: 1,
          intellect: 0,
        },
        {
          hero: dash,
          hand: blocked ? [woundingBlowRed] : [],
          life: 20,
          deck: 6,
          arena: infected ? [fabToken("bloodrot-pox")] : [],
          intellect: 0,
          resourcePoints: 0,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(incubatorImplanterRed, { from: "arsenal" });
      if (blocked) Dash.defendWith(woundingBlowRed);
      game.closeCombat({ ordering: "listed" });
      expectFabCard(Bravo, incubatorImplanterRed).toBeIn("graveyard");
      const active = infected && !blocked;
      for (let cycle = 0; cycle < 2; cycle++) {
        Bravo.endTurn();
        game.untilIdle({ ordering: "listed", optionals: "decline" });
        expectFabToken(game, "bloodrot-pox").toHaveCount((cycle === 0 ? infected : active) ? 1 : 0);
        Dash.endTurn();
        if (active) {
          game.advanceToDecision(Dash, "option");
          Dash.choose(cycle === 0 ? Dash.id : Bravo.id);
        }
        game.untilIdle({ ordering: "listed", optionals: "decline" });
        expectFabToken(game, "bloodrot-pox").toHaveCount(active ? 1 : 0);
        expectFabPlayer(Dash).toHaveLife(
          20 - (blocked ? 0 : 3) - (infected ? 2 : 0) - (cycle === 1 && active ? 2 : 0),
        );
      }
    },
  );
});
