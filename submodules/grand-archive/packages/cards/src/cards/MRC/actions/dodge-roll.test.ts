import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { dodgeRoll } from "./dodge-roll.ts";
import { it, expect } from "vitest";

/** @covers gcom2ry208-a1 */
it("requires a friendly unit and spends the three points only on non-combat damage", () => {
  const f = cardScenario(dodgeRoll, {
    reserve: 5,
    zones: { field: [giantTortoise], hand: [dodgeRoll, ...damageSpells(2, 2)] },
  });
  const { game, p, q, object, activateFor, pay } = f,
    target = p.card(giantTortoise);
  expect(() =>
    p.activate(dodgeRoll, {
      reservePayment: pay(1),
      targets: { "target-unit": [q.zone("field")[0]!.objectId] },
    }),
  ).toThrow();
  activateFor(dodgeRoll, 1, { targets: { "target-unit": [target.objectId] } });
  passEffectsStack(game);
  expect(object(target).states.has("distant")).toBe(true);
  dealSpellDamage(f, target, 2);
  dealSpellDamage(f, target, 2);
  expect(game.markedDamage(target.objectId)).toBe(1);
});
it("leaves combat damage unchanged", () => {
  const { game, p, q, activateFor } = cardScenario(dodgeRoll, {
    firstPlayer: "playerTwo",
    reserve: 2,
    zones: { hand: [dodgeRoll] },
    opponent: { field: [blitzMage] },
  });
  const hero = p.zone("field")[0]!;
  q.pass();
  activateFor(dodgeRoll, 1, { targets: { "target-unit": [hero.objectId] } });
  passEffectsStack(game);
  q.declareAttack(blitzMage, hero);
  game.resolveCombatWithoutRetaliation();
  expect(game.markedDamage(hero.objectId)).toBe(3);
});
