import { describe, expect, it } from "vitest";
import { proveRestPrevention } from "../../../testing/activated-prevention.ts";
import { proveAllyCombatStats } from "../../../testing/ally-combat-stats.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { babyBlueSlime } from "./baby-blue-slime.ts";

/** @covers 9ggfiy38t2-a1 */
describe("Baby Blue Slime Class Bonus", () => {
  for (const classBonus of [false, true])
    proveAllyCombatStats({
      card: babyBlueSlime,
      classBonus,
      power: 1,
      life: 2 + Number(classBonus),
    });
});

/** @covers 9ggfiy38t2-a2 */
it("requires a different controlled Slime and absorbs two damage across two hits", () => {
  const fixture = cardScenario(babyBlueSlime, {
    matching: false,
    reserve: 3,
    zones: { field: [babyBlueSlime, giantTortoise, blueSlime], hand: damageSpells(1, 2) },
    opponent: { field: [blueSlime] },
  });
  const { game, p, q, object } = fixture,
    source = p.card(babyBlueSlime),
    slime = p.card(blueSlime);
  const use = (ref: typeof slime) =>
    p.activateAbility(source, "9ggfiy38t2-a2", { targets: { "target-1": [ref.objectId] } });
  const before = game.state;
  for (const wrong of [p.card(giantTortoise), q.card(blueSlime), source]) {
    expect(() => use(wrong)).toThrow();
    expect(game.state).toEqual(before);
  }
  use(slime);
  passEffectsStack(game);
  expect(object(source).states.has("rested")).toBe(true);
  dealSpellDamage(fixture, slime, 1);
  expect(game.markedDamage(slime.objectId)).toBe(0);
  dealSpellDamage(fixture, slime, 2);
  expect(game.markedDamage(slime.objectId)).toBe(1);
});

proveRestPrevention({
  card: babyBlueSlime,
  abilityId: "9ggfiy38t2-a2",
  protects: "another friendly Slime",
  capacity: 2,
});
