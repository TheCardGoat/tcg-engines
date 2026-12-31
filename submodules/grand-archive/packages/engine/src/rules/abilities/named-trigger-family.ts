import type {
  GrandArchiveEventPattern,
  GrandArchiveTriggeredAbility,
} from "@tcg/grand-archive-types";

/**
 * On Enter, On Attack, On Hit and On Death refer to the object bearing the
 * ability. An observer of another object's entry does not itself have On Enter.
 */
export function grandArchiveNamedTriggerFamily(pattern: GrandArchiveEventPattern) {
  if (pattern.subject?.kind !== "source" && pattern.subject?.kind !== "ability-bearer")
    return undefined;
  switch (pattern.name) {
    case "object-entered-field":
      return "on-enter";
    case "attack-declared":
      return "on-attack";
    case "attack-hit":
      return "on-hit";
    case "object-died":
      return "on-death";
    default:
      return undefined;
  }
}

export function abilityObservesNamedTrigger(
  ability: GrandArchiveTriggeredAbility,
  triggerName: "on-attack" | "on-hit" | "on-enter",
): boolean {
  if (("intrinsic" in ability && ability.intrinsic) || !ability.trigger) return false;
  if (ability.trigger.kind !== "event") return false;
  const patterns =
    "anyOf" in ability.trigger.event ? ability.trigger.event.anyOf : [ability.trigger.event];
  return patterns.some((pattern) => grandArchiveNamedTriggerFamily(pattern) === triggerName);
}
