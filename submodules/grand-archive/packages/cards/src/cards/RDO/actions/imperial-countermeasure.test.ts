import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { imperialCountermeasure } from "./imperial-countermeasure.ts";
import { it, expect } from "vitest";

/** @covers HRPSt74B7g-a2 */
it("draws to memory and protects the target for four cumulative damage", () => {
  const f = cardScenario(imperialCountermeasure, {
    reserve: 6,
    zones: {
      hand: [imperialCountermeasure, ...damageSpells(2, 1, 2)],
      "main-deck": copies(2),
      field: [trainingSword],
    },
  });
  const { game, p, object, activateFor } = f,
    target = p.zone("field")[0]!,
    top = p.zone("main-deck")[0]!;
  activateFor(imperialCountermeasure, 1, { targets: { "target-1": [target.objectId] } });
  passEffectsStack(game);
  expect(object(top).zone).toBe("memory");
  dealSpellDamage(f, target, 2);
  dealSpellDamage(f, target, 1);
  expect(game.markedDamage(target.objectId)).toBe(0);
  dealSpellDamage(f, target, 2);
  expect(game.markedDamage(target.objectId)).toBe(1);
});
