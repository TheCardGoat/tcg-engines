import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { babyRedSlime } from "./baby-red-slime.ts";
import { it, expect } from "vitest";

/** @covers r7oifozaog-a1 */
for (const branch of ["decline", "fire", "water", "wrong class", "empty"])
  it(`trades one card for a memory draw and gains power only on Fire, ${branch}`, () => {
    const cost = branch === "water" ? giantTortoise : blitzMage;
    const { game, p, q, object, stat } = cardScenario(babyRedSlime, {
      matching: branch !== "wrong class",
      zones: {
        field: [babyRedSlime],
        hand: branch === "empty" ? [] : [cost, ...copies(1)],
        "main-deck": copies(4),
      },
      opponent: { "main-deck": copies(3) },
    });
    const ally = p.card(babyRedSlime),
      foe = q.zone("field")[0]!,
      top = p.zone("main-deck")[0]!,
      accept = branch === "water" || branch === "fire";
    p.declareAttack(ally, foe);
    passEffectsStack(game);
    if (branch !== "wrong class" && branch !== "empty") {
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      if (accept) {
        expect(() => answerDecision(game, "resolve-effect-choice", [ally.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [p.card(cost).objectId]);
        passEffectsStack(game);
      }
    }
    expect(p.cards(cost, { zone: "graveyard" })).toHaveLength(Number(accept));
    expect(object(top).zone).toBe(accept ? "memory" : "main-deck");
    expect(stat(ally, "power")).toBe(branch === "fire" ? 3 : 2);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(branch === "fire" ? 3 : 2);
    advanceToMain(game, q.id);
    expect(stat(ally, "power")).toBe(2);
  });
