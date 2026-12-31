import { damageScenario } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { stillwaterPatrol } from "../../DOA/allies/stillwater-patrol.ts";
import { describe, it, expect } from "vitest";
import { bloodseekerMagus } from "./bloodseeker-magus.ts";
import { proveEntrySelfDamage } from "../../../testing/entry-self-damage.ts";

/** @covers 3zvDCFRaoH-a1 */
describe("Bloodseeker Magus — unpreventable entry damage", () =>
  proveEntrySelfDamage(bloodseekerMagus, false));

/** @covers 3zvDCFRaoH-a2 */
for (const amount of [19, 20, 21])
  it(`requires 20 damage and becomes ephemeral only on the field, damage=${amount}`, () => {
    const { game, p, q, object, activateFor, pay } = damageScenario(bloodseekerMagus, amount, {
      reserve: 2,
      zones: { graveyard: [bloodseekerMagus], "main-deck": copies(2) },
      opponent: { field: [stillwaterPatrol], "main-deck": copies(2) },
    });
    const card = p.card(bloodseekerMagus),
      hero = p.zone("field")[0]!,
      before = game.state;
    const options = { activationMethod: "ephemerate" as const };
    expect(() => p.activate(card, { reservePayment: pay(1) })).toThrow();
    expect(game.state).toEqual(before);
    if (amount < 20) {
      expect(() => p.activate(card, { ...options, reservePayment: pay(1) })).toThrow();
      expect(game.state).toEqual(before);
      return;
    }
    activateFor(card, 1, options);
    expect(object(card).states.has("ephemeral")).toBe(false);
    passEffectsStack(game);
    expect(object(card).states.has("ephemeral")).toBe(true);
    expect(object(hero).damage).toBe(amount + 3);
    advanceToMain(game, q.id);
    q.declareAttack(stillwaterPatrol, card);
    game.resolveCombatWithoutRetaliation();
    expect(object(card).zone).toBe("banishment");
    expect(object(card).states.has("ephemeral")).toBe(false);
  });
