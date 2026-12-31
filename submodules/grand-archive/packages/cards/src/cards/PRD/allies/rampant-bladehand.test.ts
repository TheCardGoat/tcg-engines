import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { rampantBladehand } from "./rampant-bladehand.ts";
import { it, expect } from "vitest";

/** @covers 3WQKmqDgtA-a1 */
for (const branch of ["pay", "decline", "no weapon", "no class"])
  it(`chooses a controlled weapon during resolution and modifies just this attack, ${branch}`, () => {
    const { game, p, q, object, stat } = cardScenario(rampantBladehand, {
      matching: branch !== "no class",
      zones: {
        field: branch === "no weapon" ? [rampantBladehand] : [rampantBladehand, trainingSword],
      },
      opponent: { field: [trainingSword] },
    });
    const ally = p.card(rampantBladehand),
      foe = q.zone("field")[0]!,
      other = q.card(trainingSword);
    p.declareAttack(ally, foe);
    passEffectsStack(game);
    if (branch === "pay" || branch === "decline") {
      answerDecision(game, "resolve-optional-effect", branch === "pay");
      passEffectsStack(game);
      if (branch === "pay") {
        for (const wrong of [other, ally])
          expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [p.card(trainingSword).objectId]);
        passEffectsStack(game);
      }
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(branch === "pay" ? 4 : 3);
    expect(stat(ally, "power")).toBe(3);
    expect(object(other).counters.durability).toBe(2);
    if (branch !== "no weapon")
      expect(object(p.card(trainingSword)).counters.durability).toBe(branch === "pay" ? 1 : 2);
  });
