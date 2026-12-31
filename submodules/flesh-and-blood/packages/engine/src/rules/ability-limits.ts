import type { FabAbilityLimit } from "@tcg/flesh-and-blood-types";
import { fabActiveAttackIdentity } from "../game/combat.ts";
import type { FabRulesSnapshot } from "../kernel/transaction-kernel.ts";

export function abilityLimitKey(
  state: FabRulesSnapshot,
  actorId: string,
  instanceId: string,
  abilityId: string,
  per: FabAbilityLimit["per"],
): string {
  const window =
    per === "turn"
      ? `turn-${state.turnNumber}`
      : per === "game"
        ? "game"
        : per === "attack"
          ? `attack-${fabActiveAttackIdentity(state.combat?.activeLink?.activeAttack) ?? "none"}`
          : `combat-${state.combat?.chainLinkNumber ?? 0}`;
  return `${actorId}:${instanceId}:${abilityId}:${per}:${window}`;
}

/** Declared usage retained while costs, replacements and ordering are pending. */
export interface FabPlayLimit {
  readonly key: string;
  readonly count: number;
}

export function playPermissionLimit(
  state: FabRulesSnapshot,
  actorId: string,
  effectId: string,
): FabPlayLimit | undefined {
  const instance = state.continuousEffectInstances.find((effect) => effect.effectId === effectId);
  if (instance?.origin !== "static") return;
  const { source, abilityId } = instance;
  const ability = source.current.abilities.find((entry) => entry.id === abilityId);
  if (ability?.kind !== "static" || ability.staticKind !== "play" || !ability.limit) return;
  // CR 3.0.9: a new incarnation granting the same printed permission is a new source.
  return {
    key: abilityLimitKey(
      state,
      actorId,
      `${source.instanceId}#${source.ref.incarnation}`,
      abilityId,
      ability.limit.per,
    ),
    count: ability.limit.count,
  };
}
