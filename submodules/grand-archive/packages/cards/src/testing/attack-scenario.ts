import { expect } from "vitest";
import type { GrandArchiveCardInstanceRef } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "./card-scenario.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";
import { damageScenario } from "./damage-scenario.ts";

/** Pay for an attack card, then declare its combat with an explicit attacker and target. */
export function attackScenario(
  card: Parameters<typeof cardScenario>[0],
  cost: number,
  {
    zones = {},
    reserve = 0,
    damage = 0,
    ...options
  }: NonNullable<Parameters<typeof cardScenario>[1]> & { damage?: number } = {},
) {
  const setup = {
    ...options,
    zones: { ...zones, hand: [card, ...(zones.hand ?? [])] },
    reserve: reserve + cost,
  };
  const scene = damage ? damageScenario(card, damage, setup) : cardScenario(card, setup);
  const { p, q, game, pay, object } = scene;
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  const source = p.card(card, { zone: "hand" });
  const attack = (target = foe, attacker = hero, weapon?: GrandArchiveCardInstanceRef) => {
    p.activate(source, { attackAttackerId: attacker.objectId, reservePayment: pay(cost) });
    passEffectsStack(game);
    answerDecision(game, "declare-resolved-attack", {
      attackerId: attacker.objectId,
      targetIds: [target.objectId],
      ...(weapon ? { weaponIds: [weapon.objectId] } : {}),
    });
    expect(object(source).zone).toBe("intent");
  };
  return { ...scene, hero, foe, source, attack };
}
