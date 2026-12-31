import type { FabCondition, FabKeyword } from "@tcg/flesh-and-blood-types";
import type { FabEvalContext } from "../../rules-view.ts";
import type { MutableObject } from "../mutable.ts";
import { compare } from "../compare.ts";
import { refKey } from "../helpers.ts";

/** CR 8.3.23. Use the same power for a state trigger and for damage. */
export function piercingBonus(
  keywords: readonly FabKeyword[],
  defendedByEquipment: boolean,
): number {
  if (!defendedByEquipment) return 0;
  let bonus = 0;
  for (const keyword of keywords) {
    if (keyword.name === "piercing" && "value" in keyword && typeof keyword.value === "number") {
      bonus += keyword.value;
    }
  }
  return bonus;
}

export function evaluateAttackPower(
  condition: Extract<FabCondition, { type: "attack-power" | "attack-defense" }>,
  context: FabEvalContext,
  objects: ReadonlyMap<string, MutableObject>,
): boolean {
  const combat = context.facts?.combat;
  if (!combat) return false;
  const attack = objects.get(refKey(combat.attack))?.properties;
  if (attack?.numeric.power === undefined) return false;
  const onChain = context.facts?.combatChainInstanceIds;
  const defendedByEquipment = combat.defending.some(
    (ref) =>
      (!onChain || onChain.includes(ref.instanceId)) &&
      objects.get(refKey(ref))?.properties.types.includes("Equipment"),
  );
  const power = attack.numeric.power + piercingBonus(attack.keywords, defendedByEquipment);
  return compare(power, condition.comparison, context, objects);
}
