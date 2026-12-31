import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { willToSave } from "./will-to-save.ts";
import { it, expect } from "vitest";

/** @covers qUd2uwAPvh-a1 */
for (const mode of ["rest", "decline", "already rested"])
  it(`awards preparation only after actually resting the champion, ${mode}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(willToSave, {
      reserve: 2,
      zones: { field: [trainingSword], hand: [willToSave] },
    });
    const hero = p.zone("field")[0]!;
    if (mode === "already rested") {
      p.declareAttack(hero, q.zone("field")[0]!, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
    }
    activateFor(willToSave, 1);
    passEffectsStack(game);
    if (mode !== "already rested" || currentDecision(game)) {
      answerDecision(game, "resolve-optional-effect", mode !== "decline");
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(hero).states.has("rested")).toBe(mode !== "decline");
    expect(object(hero).counters.preparation ?? 0).toBe(mode === "rest" ? 1 : 0);
  });
