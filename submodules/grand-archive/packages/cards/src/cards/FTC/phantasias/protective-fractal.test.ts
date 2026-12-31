import { expect, it } from "vitest";
import { proveRestPrevention } from "../../../testing/activated-prevention.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { protectiveFractal } from "./protective-fractal.ts";

/** @covers 1lw9n0wpbh-a2 */
for (const friendly of [true, false])
  it(`rests to protect only the chosen champion from the next point, friendly=${friendly}`, () => {
    const fixture = cardScenario(protectiveFractal, {
      reserve: 6,
      zones: { field: [protectiveFractal, giantTortoise], hand: damageSpells(1, 2, 2, 1) },
    });
    const { game, p, q, object } = fixture,
      source = p.card(protectiveFractal),
      hero = (friendly ? p : q).zone("field")[0]!,
      other = (friendly ? q : p).zone("field")[0]!;
    const use = (ref: typeof hero) =>
      p.activateAbility(source, "1lw9n0wpbh-a2", { targets: { "target-1": [ref.objectId] } });
    expect(() => use(p.card(giantTortoise))).toThrow();
    use(hero);
    expect(object(source).states.has("rested")).toBe(true);
    expect(() => use(hero)).toThrow();
    passEffectsStack(game);
    dealSpellDamage(fixture, other, 1);
    expect(game.markedDamage(other.objectId)).toBe(1);
    dealSpellDamage(fixture, hero, 2);
    expect(game.markedDamage(hero.objectId)).toBe(1);
    dealSpellDamage(fixture, hero, 1);
    expect(game.markedDamage(hero.objectId)).toBe(2);
  });

proveRestPrevention({
  card: protectiveFractal,
  abilityId: "1lw9n0wpbh-a2",
  protects: "champion",
  capacity: 1,
});
