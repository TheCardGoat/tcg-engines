import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { slateWhetstone } from "../../P24/items/slate-whetstone.ts";
import { rustedWarshield } from "../../ALC/items/rusted-warshield.ts";
import { surgeProtector } from "./surge-protector.ts";
import { it, expect } from "vitest";

/** @covers qigcom2ry2-a1 */
it("grants the controlled Shield one prevention by sacrificing that Shield", () => {
  const f = cardScenario(surgeProtector, {
    reserve: 7,
    zones: {
      field: [rustedWarshield, slateWhetstone],
      hand: [surgeProtector, ...damageSpells(1, 2, 2)],
    },
    opponent: { field: [rustedWarshield] },
  });
  const { game, p, q, object, activateFor, pay } = f,
    shield = p.card(rustedWarshield),
    hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  for (const wrong of [p.card(slateWhetstone), q.card(rustedWarshield)])
    expect(() =>
      p.activate(surgeProtector, {
        reservePayment: pay(2),
        targets: { "target-shield": [wrong.objectId] },
      }),
    ).toThrow();
  activateFor(surgeProtector, 2, { targets: { "target-shield": [shield.objectId] } });
  passEffectsStack(game);
  dealSpellDamage(f, foe, 1);
  expect(object(foe).damage).toBe(1);
  expect(object(shield).zone).toBe("field");
  dealSpellDamage(f, hero, 2);
  expect(object(hero).damage).toBe(0);
  expect(object(shield).zone).toBe("banishment");
  dealSpellDamage(f, hero, 2);
  expect(object(hero).damage).toBe(2);
});
