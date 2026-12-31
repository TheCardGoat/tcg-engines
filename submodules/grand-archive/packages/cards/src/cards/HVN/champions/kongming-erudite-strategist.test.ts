import { chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import {
  startWithShiftingCurrentsNorth,
  advanceToMain as advanceWithMastery,
} from "../../../testing/shifting-currents.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { copies, scenarioHandles } from "../../../testing/card-scenario.ts";
import { usurpTheWinds } from "../actions/usurp-the-winds.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { kongmingEruditeStrategist } from "./kongming-erudite-strategist.ts";

/** @covers 0i139x5eub-a1 */
describe("Kongming, Erudite Strategist — Lineage restriction", () => {
  proveChampionLineage({
    card: kongmingEruditeStrategist,
    lineageName: "Kongming",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers 0i139x5eub-a2 */
for (const [index, direction] of (["north", "east", "south", "west"] as const).entries())
  for (const expired of [false, true])
    it(`binds only the ${direction} card through the opponent's turn, expired=${expired}`, () => {
      const game = startWithShiftingCurrentsNorth({
        lineage: [enableAllTestElements(lineageTestChampion("Kongming", 1))],
        playerOneZones: {
          hand: [nascentBlast, usurpTheWinds, ...copies(7)],
          "material-deck": [kongmingEruditeStrategist],
          "main-deck": copies(15),
        },
      });
      const { p, q, pay, object } = scenarioHandles(game);
      p.activate(nascentBlast, {
        reservePayment: pay(3),
        targets: { "target-1": [q.zone("field")[0]!.objectId] },
      });
      passEffectsStack(game);
      advanceWithMastery(game, q.id);
      advanceToPhase(game, p.id, "materialize");
      const top = p.zone("main-deck").slice(0, 4);
      p.materialize(kongmingEruditeStrategist);
      passEffectsStack(game);
      advanceWithMastery(game, p.id);
      for (const ref of top) expect(object(ref).zone).toBe("banishment");
      if (direction !== "north") {
        chooseCurrents(game, p.id, direction);
        passEffectsStack(game);
      }
      if (expired) {
        advanceWithMastery(game, q.id);
        advanceWithMastery(game, p.id);
      }
      for (const [i, ref] of top.entries()) {
        if (expired || i !== index) expect(() => p.activate(ref)).toThrow();
      }
      if (!expired) {
        p.activate(top[index]!);
        passEffectsStack(game);
        expect(object(top[index]!).zone).toBe("field");
      }
    });
