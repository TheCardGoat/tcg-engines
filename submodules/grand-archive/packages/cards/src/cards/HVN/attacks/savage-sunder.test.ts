import { attackScenario } from "../../../testing/attack-scenario.ts";
import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { savageSunder } from "./savage-sunder.ts";

/** @covers 5mnvohcd0o-a2 */
describe("Savage Sunder — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: savageSunder });
});

/** @covers 5mnvohcd0o-a1 */
for (const branch of ["accept", "decline", "off-class"])
  it(`recovers up to five only after a hit, ${branch}`, () => {
    const { game, attack, hero, object, foe } = attackScenario(savageSunder, 3, {
      matching: branch !== "off-class",
      damage: 8,
    });
    attack();
    expect(object(hero).damage).toBe(8);
    if (branch !== "off-class") {
      advanceCombatToTrigger(game, "5mnvohcd0o-a1");
      passEffectsStack(game);
      expect(object(foe).damage).toBe(3);
      answerDecision(game, "resolve-optional-effect", branch === "accept");
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(branch === "accept" ? 3 : 8);
  });
