/** CR 7.3.2f and 7.5.2c. A paid additional target can include an object.
 * A continuous additional-hero grant (Bolfar) only admits another hero. */
import type { FabAttackTargetCandidate } from "./legality/types.ts";
import type { FabEvaluatedObject } from "./rules-view.ts";
import type { FabAttackTarget } from "../state.ts";
import type { FabObjectRef } from "./continuous/ir.ts";
import type { FabRulesView } from "./rules-view.ts";
import { continuousEffectInstanceIsActive } from "./continuous/runtime.ts";
import { buildFabRulesView } from "./state-rules-view.ts";
import type { FabRulesSnapshot } from "../kernel/transaction-kernel.ts";

/** True when a continuous attack-target / additional-hero grant applies to this attack. */
export function attackAllowsAdditionalHero(
  state: FabRulesSnapshot,
  actorId: string,
  attackInstanceId: string,
  view: FabRulesView = buildFabRulesView(state),
): boolean {
  const attackRecord = state.objects[attackInstanceId];
  if (!attackRecord) return false;
  const attackRef: FabObjectRef = {
    instanceId: attackRecord.instanceId,
    incarnation: attackRecord.incarnation,
  };
  const attack = view.object(attackRef);
  if (!attack) return false;

  // Latched subjects on active attack-target rules (post-announce).
  for (const rule of view.rules("attack-target")) {
    if (rule.mode !== "allow") continue;
    if (rule.parameters.kind !== "rule-modification") continue;
    if (rule.parameters.attackTargetMode !== "additional-hero") continue;
    if (
      rule.scope.kind === "objects" &&
      rule.scope.subjects.some((subject) => subject.instanceId === attackInstanceId)
    )
      return true;
  }

  // Prospective: unconsumed future-applicability grants that will latch on announce.
  for (const instance of state.continuousEffectInstances) {
    if (instance.controllerId !== actorId) continue;
    if (!continuousEffectInstanceIsActive(state, instance)) continue;
    const future = instance.futureApplicability;
    if (!future || future.remaining <= 0) continue;
    const atom = instance.atoms.find(
      (candidate) =>
        candidate.kind === "rule" &&
        candidate.action === "attack-target" &&
        candidate.mode === "allow" &&
        candidate.parameters.kind === "rule-modification" &&
        candidate.parameters.attackTargetMode === "additional-hero",
    );
    if (!atom || atom.kind !== "rule") continue;
    if (
      view.matchesFilter(attack, future.filter, {
        controllerId: instance.controllerId,
        source: instance.source.ref,
        bindings:
          instance.origin === "layer"
            ? instance.lockedBindings
            : { objects: {}, numbers: {}, strings: {} },
      })
    ) {
      return true;
    }
  }
  return false;
}

/** Resolve a hero-seat attack target from a player id string. */
export function resolveHeroAttackTarget(
  state: FabRulesSnapshot,
  playerId: string,
): FabAttackTarget | null {
  const player = state.players[playerId];
  if (!player) return null;
  return { kind: "hero", playerId: player.playerId };
}

/** Bind the target choice and any optional payment in one authoritative quote.
 * Use the same attack restrictions for both targets, including mandatory targets. */
export function quoteAdditionalAttackTarget(
  state: FabRulesSnapshot,
  actorId: string,
  attack: FabEvaluatedObject,
  primary: FabAttackTargetCandidate | undefined,
  candidates: readonly FabAttackTargetCandidate[],
  requestedId: string | null | undefined,
  view: FabRulesView,
) {
  const extra = candidates.find(
    (c) => c.targetId === requestedId && c.targetId !== primary?.targetId,
  );
  const granted =
    extra?.kind === "hero" &&
    attackAllowsAdditionalHero(state, actorId, attack.ref.instanceId, view);
  for (const ability of attack.current.abilities) {
    if (ability.kind !== "static") continue;
    const cost = ability.playEffect;
    if (
      cost?.role !== "additional-cost" ||
      !cost.optional ||
      cost.then?.type !== "rule-modification" ||
      cost.then.mode !== "allow" ||
      cost.then.action !== "attack-target" ||
      cost.then.target !== "additional-target" ||
      cost.cost?.class !== "asset" ||
      cost.cost.type !== "resources" ||
      typeof cost.cost.amount !== "number"
    )
      continue;
    return {
      target: extra?.target,
      cost: { abilityId: ability.id, resources: cost.cost.amount, selected: !!extra && !granted },
    };
  }
  return { target: granted ? extra.target : undefined, cost: undefined };
}
