import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe, it, expect } from "vitest";
import { hideInBush } from "./hide-in-bush.ts";

/** @covers hj1trn0yet-a1 */
describe("Hide in Bush Brew", () => {
  proveBrewPotion({
    card: hideInBush,
    reserveCost: 5,
    ingredients: [fraysia, springleaf, blightroot, manaroot],
    wrongIngredients: [fraysia, springleaf, blightroot, woodlandSquirrels],
  });
});

/** @covers hj1trn0yet-a2 */
for (const declared of [true, false])
  it(`Stealth makes our champion illegal as a new or existing attack target, declared=${declared}`, () => {
    const { p, q, game, object, pay } = cardScenario(hideInBush, {
      firstPlayer: "playerTwo",
      reserve: 5,
      zones: { hand: [hideInBush], field: [giantTortoise], "main-deck": copies(4) },
      opponent: { field: [giantTortoise, blitzMage], "main-deck": copies(5) },
    });
    const hero = p.zone("field")[0]!,
      other = p.card(giantTortoise),
      attacker = q.card(giantTortoise),
      second = q.card(blitzMage);
    if (declared) q.declareAttack(attacker, hero);
    q.pass();
    p.activate(hideInBush, { reservePayment: pay(5) });
    passEffectsStack(game);
    const hidden = (ref = hero) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
        (k) => k.name === "stealth",
      );
    expect(hidden()).toBe(true);
    expect(hidden(other)).toBe(false);
    if (declared) game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(0);
    expect(() => q.declareAttack(second, hero)).toThrow();
    q.declareAttack(second, other);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(other.objectId)).toBe(3);
    advanceToMain(game, q.id, game.state.turn.number);
    expect(hidden()).toBe(false);
    q.declareAttack(second, hero);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(3);
  });
