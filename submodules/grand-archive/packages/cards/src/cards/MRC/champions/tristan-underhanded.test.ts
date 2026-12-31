import { expectAgilityThree } from "../../../testing/entry-agility.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { tristanUnderhanded } from "./tristan-underhanded.ts";
import { it, expect } from "vitest";

/** @covers bjlwabipl6-a1 */
for (const prepare of [true, false])
  it(`chooses between preparation and Agility 3 after leveling, prepare=${prepare}`, () => {
    const { game, p, object } = cardScenario(tristanUnderhanded, {
      phase: "materialize",
      zones: { "material-deck": [tristanUnderhanded], memory: copies(5), "main-deck": copies(5) },
    });
    const hero = p.zone("field")[0]!;
    p.materialize(tristanUnderhanded);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", prepare);
    passEffectsStack(game);
    expect(object(hero).counters.preparation ?? 0).toBe(Number(prepare));
    advanceToMain(game, p.id);
    expectAgilityThree(game, !prepare);
  });
