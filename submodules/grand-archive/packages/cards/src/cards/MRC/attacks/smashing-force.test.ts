import { announceTrigger } from "../../../testing/announce-trigger.ts";
import {
  answerDecision,
  passEffectsStack,
  declareResolvedAttack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { beseechedFatestone } from "../../HVN/items/beseeched-fatestone.ts";
import { draughtOfStamina } from "../../PRD/items/draught-of-stamina.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { smashingForce } from "./smashing-force.ts";
import { it, expect } from "vitest";

/** @covers 88rx6p3p5i-a1 */
for (const branch of ["pay", "decline", "no class"])
  it(`announces the item after banishing exactly two Fire cards, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(smashingForce, {
      matching: branch !== "no class",
      reserve: 4,
      zones: {
        hand: [smashingForce],
        graveyard: [blitzMage, fireball, reduceToAsh, giantTortoise],
      },
      opponent: {
        field: [draughtOfStamina, beseechedFatestone, channelingStone],
        graveyard: [fireball],
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      item = q.card(draughtOfStamina);
    p.activate(smashingForce, { attackAttackerId: hero.objectId, reservePayment: pay(4) });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "Smashing Force");
    if (branch !== "no class") {
      advanceCombatToTrigger(game, "88rx6p3p5i-a1");
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", branch === "pay");
      passEffectsStack(game);
    }
    if (branch === "pay") {
      const first = p.card(blitzMage),
        second = p.card(fireball);
      const choose = (cards: (typeof first)[]) =>
        answerDecision(
          game,
          "resolve-effect-choice",
          cards.map((c) => c.objectId),
        );
      for (const bad of [[first], [first, q.card(fireball)], [first, p.card(giantTortoise)]])
        expect(() => choose(bad)).toThrow();
      choose([first, second]);
      passEffectsStack(game);
      expect(object(first).zone).toBe("banishment");
      expect(object(second).zone).toBe("banishment");
      announceTrigger(
        game,
        [item],
        [[q.card(beseechedFatestone)], [q.card(channelingStone)], [foe]],
      );
      expect(object(item).zone).toBe("field");
      passEffectsStack(game);
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4);
    expect(p.zone("banishment")).toHaveLength(branch === "pay" ? 2 : 0);
    expect(object(item).zone).toBe(branch === "pay" ? "graveyard" : "field");
  });
