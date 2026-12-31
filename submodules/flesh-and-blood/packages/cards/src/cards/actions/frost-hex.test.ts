import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { frostbite } from "../tokens/frostbite.ts";
import { dash } from "../heroes/dash.ts";
import { iyslander } from "../heroes/iyslander.ts";
import { snatchRed } from "./snatch.ts";
import { frostHexBlue } from "./frost-hex.ts";

describe("Frost Hex (UPR126) AAA", () => {
  for (const count of [0, 1, 2]) {
    it(`enters under the opponent's control and deals damage only from their ${count} Frostbites`, () => {
      const game = FabTestEngine.start(
        {
          hero: iyslander,
          hand: [frostHexBlue],
          life: 20,
          resourcePoints: 3,
          actionPoints: 1,
          deck: 8,
        },
        { hero: dash, arena: Array.from({ length: count }, () => frostbite), life: 20, deck: 8 },
        FAB_MANUAL_HARNESS,
      );
      const Iyslander = game.as(iyslander);
      const Dash = game.as(dash);
      Iyslander.play(frostHexBlue);
      game.untilIdle();
      expectFabCard(Dash, frostHexBlue).toBeIn("arena");
      expectFabPlayer(Dash).toHaveLife(20).toHaveTokenCount("frostbite", count);
      Iyslander.endTurn();
      game.untilIdle();
      expectFabPlayer(Dash).toBeActive().toHaveLife(20).toHaveTokenCount("frostbite", count);

      Dash.endTurn();
      // The independent end-phase triggers commute. Destruction does not
      // cancel the damage trigger that the Frostbite already placed.
      game.untilIdle({ ordering: "listed" });
      expectFabPlayer(Dash)
        .toHaveLife(20 - count)
        .toHaveTokenCount("frostbite", 0);
      expectFabPlayer(Iyslander).toHaveLife(20);
      expectFabCard(Dash, frostHexBlue).toBeIn("arena");
    });
  }

  it("boundary: it is not an attack", () => {
    const game = FabTestEngine.start(
      { hero: iyslander, hand: [frostHexBlue], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Iyslander = game.as(iyslander);
    Iyslander.play(frostHexBlue);
    game.helpers.resolveUntilIdle();
    expect(Iyslander.zone("combatChain")).toHaveLength(0);
  });

  it("boundary: defends for its printed 3{d}", () => {
    const game = FabTestEngine.start(
      { hero: iyslander, hand: [frostHexBlue], life: 20, deck: 6 },
      { hero: dash, hand: [snatchRed], resourcePoints: 1, actionPoints: 1, life: 20, deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Iyslander = game.as(iyslander);
    const Dash = game.as(dash);
    Dash.playAttack(snatchRed);
    game.advanceCombatTo("defend");
    Iyslander.defendWith([frostHexBlue]);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Iyslander).toHaveLife(19);
  });
});
