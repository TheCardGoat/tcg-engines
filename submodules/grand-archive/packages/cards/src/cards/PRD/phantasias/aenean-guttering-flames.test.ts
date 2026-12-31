import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { cardScenario, copies, scenarioHandles } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { aeneanGutteringFlames } from "./aenean-guttering-flames.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { proveEntryDrawDiscard } from "../../../testing/entry-draw-discard.ts";

/** @covers JGQ9LO5DFv-a1 */
describe("aeneanGutteringFlames — level discount", () => {
  proveLevelActivationDiscount({
    card: aeneanGutteringFlames,
    discount: 2,
    threshold: 3,
    classBonus: true,
    preparation: "ordinary",
  });
});

/** @covers JGQ9LO5DFv-a2 */
describe("Aenean Guttering Flames — entry draw then discard", () =>
  proveEntryDrawDiscard(aeneanGutteringFlames));

/** @covers JGQ9LO5DFv-a3 */
for (const matching of [true, false])
  it(`increases friendly Fire Aenean Spell damage with the right class only, class=${matching}`, () => {
    const scene = cardScenario(aeneanGutteringFlames, {
      reserve: 6,
      matching,
      zones: { field: [aeneanGutteringFlames], hand: damageSpells(2, 1, "unpreventable") },
      opponent: {
        field: [giantTortoise],
        hand: [...damageSpells(2), ...copies(2)],
        "main-deck": copies(3),
      },
    });
    const { game, p, q, object } = scene;
    const foe = q.zone("field")[0]!,
      ally = q.card(giantTortoise),
      hero = p.zone("field")[0]!;
    dealSpellDamage(scene, foe, 2);
    expect(object(foe).damage).toBe(matching ? 3 : 2);
    dealSpellDamage(scene, foe, 1);
    expect(object(foe).damage).toBe(matching ? 4 : 3);
    dealSpellDamage(scene, ally, "unpreventable");
    expect(game.markedDamage(ally.objectId)).toBe(matching ? 3 : 2);
    advanceToMain(game, q.id);
    dealSpellDamage(scenarioHandles(game, q.id, p.id), hero, 2);
    expect(object(hero).damage).toBe(2);
  });
