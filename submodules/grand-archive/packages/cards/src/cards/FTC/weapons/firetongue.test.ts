import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blazingDestrier } from "../../RDO/allies/blazing-destrier.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { firetongue } from "./firetongue.ts";
import { it, expect } from "vitest";

/** @covers j4lx6xwr42-a1 */
for (const branch of ["pay", "decline", "no fire", "no class"])
  it(`spends a Fire graveyard card for durability before combat damage, ${branch}`, () => {
    const { p, q, game, object } = cardScenario(firetongue, {
      matching: branch !== "no class",
      zones: {
        field: [firetongue],
        graveyard:
          branch === "no fire" ? [giantTortoise] : [giantTortoise, blitzMage, blazingDestrier],
      },
      opponent: { graveyard: [blitzMage] },
    });
    const weapon = p.card(firetongue),
      foe = q.zone("field")[0]!;
    p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [weapon.objectId] });
    passEffectsStack(game);
    if (branch === "pay" || branch === "decline") {
      answerDecision(game, "resolve-optional-effect", branch === "pay");
      passEffectsStack(game);
      if (branch === "pay") {
        for (const invalid of [p.card(giantTortoise), q.card(blitzMage)])
          expect(() => answerDecision(game, "resolve-effect-choice", [invalid.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [p.card(blitzMage).objectId]);
        passEffectsStack(game);
      }
    }
    expect(object(weapon).counters.durability).toBe(branch === "pay" ? 2 : 1);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(2);
    expect(object(weapon).zone).toBe(branch === "pay" ? "field" : "banishment");
    expect(p.cards(blitzMage, { zone: "banishment" })).toHaveLength(Number(branch === "pay"));
  });
