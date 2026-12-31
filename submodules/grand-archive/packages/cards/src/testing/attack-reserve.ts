import { expect, it } from "vitest";
import type { GrandArchiveTestCardDefinition } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "./card-scenario.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../cards/DOA/allies/blitz-mage.ts";

/** Pay on attack declaration. The field includes a separate, untaxed attacker. */
export function proveAttackReserve(
  card: GrandArchiveTestCardDefinition,
  {
    cost,
    power,
    durability,
    water = 0,
  }: { cost: number; power: number; durability?: number; water?: number },
) {
  it(`requires exactly ${cost} reserve for this attacker or weapon with ${water} Water cards in the graveyard`, () => {
    const { p, q, game, object, pay } = cardScenario(card, {
      reserve: cost + 1,
      matching: false,
      zones: { field: [card, blitzMage], graveyard: [...copies(water, giantTortoise), blitzMage] },
      opponent: { graveyard: [giantTortoise] },
    });
    const source = p.card(card),
      attacker = durability ? p.zone("field")[0]! : source,
      target = q.zone("field")[0]!;
    p.declareAttack(p.card(blitzMage, { zone: "field" }), target);
    game.resolveCombatWithoutRetaliation();
    expect(p.zone("memory")).toHaveLength(0);
    const attack = (n: number) =>
      p.declareAttack(attacker, target, {
        ...(durability ? { weaponIds: [source.objectId] } : {}),
        reservePayment: pay(n),
      });
    const before = game.state;
    if (cost > 0) expect(() => attack(cost - 1)).toThrow();
    expect(() => attack(cost + 1)).toThrow();
    expect(game.state).toEqual(before);
    attack(cost);
    expect(object(attacker).states.has("rested")).toBe(true);
    expect(p.zone("memory")).toHaveLength(cost);
    if (durability) expect(object(source).counters.durability).toBe(durability);
    expect(object(target).damage).toBe(3);
    game.resolveCombatWithoutRetaliation();
    if (durability) expect(object(source).counters.durability).toBe(durability - 1);
    expect(object(target).damage).toBe(3 + power);
  });
}
