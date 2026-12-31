import type { AcAbility, AcAbilityCost, AcCondition, AcEffect } from "@tcg/alpha-clash-types";

function costRequiresX(cost: AcAbilityCost | undefined): boolean {
  return (
    (cost?.kind === "resources" && cost.cost.x === true) ||
    (cost?.kind === "health" && cost.amount === "x")
  );
}

function conditionRequiresX(condition: AcCondition): boolean {
  switch (condition.type) {
    case "compareAmounts":
      return condition.left === "x" || condition.right === "x";
    case "not":
      return conditionRequiresX(condition.condition);
    case "allOf":
      return condition.conditions.some(conditionRequiresX);
    default:
      return false;
  }
}

/** Inspect executable amounts, not printed prose, labels, or future granted abilities. */
function effectsRequireX(effects: readonly AcEffect[]): boolean {
  return effects.some((effect) => {
    if (
      ("amount" in effect && effect.amount === "x") ||
      ("min" in effect && effect.min === "x") ||
      ("max" in effect && effect.max === "x") ||
      ("count" in effect && effect.count === "x")
    )
      return true;
    if (effect.type === "revealTop" && effect.pick?.amount === "x") return true;
    if (effect.type === "conditional" && conditionRequiresX(effect.condition)) return true;
    if (effect.type === "optional" && costRequiresX(effect.cost)) return true;
    if (
      effect.type === "chooseOne" &&
      effect.options.some((option) => effectsRequireX(option.effects))
    )
      return true;
    if (
      effect.type === "revealTopChoice" &&
      (effectsRequireX(effect.take) || effectsRequireX(effect.decline))
    )
      return true;
    if ("effects" in effect && effectsRequireX(effect.effects)) return true;
    if ("then" in effect && effect.then && effectsRequireX(effect.then)) return true;
    if ("otherwise" in effect && effect.otherwise && effectsRequireX(effect.otherwise)) return true;
    if ("thenIfDealt" in effect && effect.thenIfDealt && effectsRequireX(effect.thenIfDealt))
      return true;
    if (
      "thenIfDefeated" in effect &&
      effect.thenIfDefeated &&
      effectsRequireX(effect.thenIfDefeated)
    )
      return true;
    if ("thenIfMoved" in effect && effect.thenIfMoved && effectsRequireX(effect.thenIfMoved))
      return true;
    if ("thenIfEngaged" in effect && effect.thenIfEngaged && effectsRequireX(effect.thenIfEngaged))
      return true;
    if (
      "thenIfDetached" in effect &&
      effect.thenIfDetached &&
      effectsRequireX(effect.thenIfDetached)
    )
      return true;
    return false;
  });
}

/** 107.3a/e: choose undefined X on activation; derived amounts are evaluated by the engine. */
export function activationRequiresX(
  ability: Extract<AcAbility, { kind: "activated" }>,
  selectedCost: AcAbilityCost | undefined,
): boolean {
  return (
    ability.discardCost?.xBonus === undefined &&
    (costRequiresX(selectedCost) || effectsRequireX(ability.effects))
  );
}
