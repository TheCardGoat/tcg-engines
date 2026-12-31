import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { varicoseAmplification } from "./varicose-amplification.ts";

/** @covers Tt2Ew9RmIt-a1 */
describe("Varicose Amplification Fast Activation", () => {
  proveClassBonusFastActivation(varicoseAmplification, "none");
});

/** @covers Tt2Ew9RmIt-a2 */
/** @covers Tt2Ew9RmIt-a3 */
for (const damage of [0, 2, 5])
  it(`counts only damage to its own champion and empowers once using blood at sacrifice, damage=${damage}`, () => {
    const { game, p, q, object, pay } = cardScenario(varicoseAmplification, {
      firstPlayer: "playerTwo",
      reserve: 4,
      zones: {
        field: [varicoseAmplification, giantTortoise],
        hand: copies(2, fireball),
        "main-deck": copies(3),
      },
      opponent: { field: [galesMare, blitzMage, woodlandSquirrels], "main-deck": copies(3) },
    });
    const source = p.card(varicoseAmplification),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    q.declareAttack(woodlandSquirrels, p.card(giantTortoise));
    game.resolveCombatWithoutRetaliation();
    expect(object(source).counters["named:blood"] ?? 0).toBe(0);
    for (const attacker of [galesMare, blitzMage].slice(
      0,
      damage === 5 ? 2 : damage === 2 ? 1 : 0,
    )) {
      q.declareAttack(attacker, hero);
      game.resolveCombatWithoutRetaliation();
    }
    expect(object(hero).damage).toBe(damage);
    expect(object(source).counters["named:blood"] ?? 0).toBe(damage);
    advanceToPhase(game, p.id, "main");
    expect(object(source).zone).toBe("field");
    passEffectsStack(game);
    expect(object(source).zone).toBe("graveyard");
    expect(object(source).counters["named:blood"] ?? 0).toBe(0);
    for (const [i, card] of p.cards(fireball).entries()) {
      p.activate(card, { targets: { "target-1": [foe.objectId] }, reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(foe).damage).toBe(4 + damage + i);
    }
  });
