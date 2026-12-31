import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { tacticalRetreat } from "./tactical-retreat.ts";

/** @covers sn0ye3aebj-a2 */
describe("Tactical Retreat — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: tacticalRetreat });
});

/** @covers sn0ye3aebj-a1 */
for (const defending of [false, true])
  it(`ends combat and banishes the spell underneath only for a defender, defending=${defending}`, () => {
    const { p, q, game, pay } = cardScenario(tacticalRetreat, {
      reserve: 4,
      zones: { hand: [tacticalRetreat, flickeringCinder], field: [giantTortoise] },
      opponent: { field: [imperialRifleman] },
    });
    const hero = q.zone("field")[0]!,
      defender = q.card(imperialRifleman),
      attacker = p.card(giantTortoise),
      chosen = defending ? defender : attacker,
      cinder = p.card(flickeringCinder);
    p.declareAttack(attacker, defender);
    p.activate(cinder, { reservePayment: pay(1), targets: { "target-1": [hero.objectId] } });
    p.activate(tacticalRetreat, {
      reservePayment: pay(3),
      targets: { "target-1": [chosen.objectId] },
    });
    const restored = resumeScenario(game);
    passEffectsStack(restored.game);
    expect(restored.object(chosen).states.has("distant")).toBe(true);
    expect(restored.object(cinder).zone).toBe(defending ? "banishment" : "graveyard");
    expect(restored.object(hero).damage).toBe(defending ? 0 : 1);
    expect(Boolean(restored.game.state.combat)).toBe(!defending);
    if (!defending) restored.game.resolveCombatWithoutRetaliation();
    expect(restored.game.markedDamage(defender.objectId)).toBe(defending ? 0 : 1);
  });
