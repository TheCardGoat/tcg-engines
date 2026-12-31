import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { trainedSaurian } from "./trained-saurian.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Trained Saurian (SPW012) AAA", () => {
  it.each([19, 20, 21])(
    "attacks only at the start of its controller’s action phase when behind on life (%i)",
    (life) => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [], life: 20, arsenal: [snatchRed], intellect: 0, deck: 6 },
        { hero: bravo, life, arena: [trainedSaurian], hand: [], intellect: 0, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Dash = game.as(dash);
      expectCombat(game).toBeClosed();
      Dash.endTurn();
      if (life < 20) {
        game.advanceUntil({ stopAt: "defend" });
        expectCombat(game).toHaveAttackPower(4);
        game.closeCombat({ entityTargets: "maximum" });
        expectFabPlayer(Dash).toHaveLife(16);
        expectFabCard(Dash, snatchRed).toBeIn("graveyard");
      } else {
        game.untilIdle();
        expectCombat(game).toBeClosed();
        expectFabPlayer(Dash).toHaveLife(20);
        expectFabCard(Dash, snatchRed).toBeIn("arsenal");
      }
    },
  );
});
