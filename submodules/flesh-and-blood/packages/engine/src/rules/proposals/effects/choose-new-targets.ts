import type { FabEffect } from "@tcg/flesh-and-blood-types";
import { fabPlayerId } from "../../../game/identity.ts";
import type { FabAttackTarget } from "../../../state.ts";
import { quoteFabAttackTargets } from "../../legality/attack-targets.ts";
import type { FabAttackTargetCandidate } from "../../legality/types.ts";
import { sameFabTarget, type FabTargetRef } from "../../targets.ts";
import { declaredDamageSteps } from "../../targeted-damage.ts";
import type { FabGameEventDataByName } from "../../events.ts";
import type { FabTargetMap, MutableFabTargetMap } from "../../targets.ts";
import type { FabTargetCandidate } from "../../../kernel/trigger-declaration.ts";
import { legalFabDecisionTargets } from "../../../runtime-targets.ts";
import type { FabEffectProposalResult, ProposalContext } from "../shared.ts";
import { attackTargetController, baseEvent, unsupported } from "../shared.ts";

type RetargetContext = Pick<ProposalContext, "state" | "layer">;

interface RetargetChoice {
  readonly path: readonly number[];
  readonly candidates: readonly FabTargetCandidate[];
}

type RetargetPlan =
  | { kind: "complete"; changes: FabGameEventDataByName["retarget-layer"][] }
  | { kind: "choice"; choice: RetargetChoice }
  | { kind: "invalid" };

/** Quote from the original layer and controller. Rebuild the choices in
 * order so a change to an earlier target also affects dependent targets. */
function effectRetargetPlan(
  ctx: RetargetContext,
  path: readonly number[],
  answers: FabTargetMap,
): RetargetPlan {
  const layerId = ctx.layer.bindings["targeted-layer"];
  const layer = ctx.state.rulesStack.find((entry) => entry.layerId === layerId);
  const changes: FabGameEventDataByName["retarget-layer"][] = [];
  if (!layer) return { kind: "complete", changes };
  let ordinal = 0;
  for (const { step, targets, requirements } of declaredDamageSteps(layer)) {
    const declaredTargets: MutableFabTargetMap = { ...targets };
    for (const { key: targetKey, target } of requirements) {
      const existing = targets[targetKey] ?? [];
      for (const [index, original] of existing.entries()) {
        const choicePath = [...path, ordinal++];
        const current = declaredTargets[targetKey] ?? [];
        const candidates = legalFabDecisionTargets(
          ctx.state,
          {
            source: layer.source,
            controllerId: layer.controllerId,
            abilityId: layer.kind === "card" ? layer.layerId : layer.abilityId,
            bindings: layer.bindings,
            declaredTargets,
          },
          target,
        ).filter((candidate) => !current.some((entry) => sameFabTarget(entry, candidate.target)));
        if (!candidates.length) continue;
        const selected = answers[choicePath.join(".")];
        if (!selected && candidates.length > 1)
          return { kind: "choice", choice: { path: choicePath, candidates } };
        const replacement = selected
          ? selected.length === 1 &&
            candidates.find((candidate) => sameFabTarget(candidate.target, selected[0]!))?.target
          : candidates[0]!.target;
        if (!replacement) return { kind: "invalid" };
        changes.push({ layerId: layer.layerId, step, targetKey, index, original, replacement });
        declaredTargets[targetKey] = current.map((entry, i) => (i === index ? replacement : entry));
      }
    }
  }
  return { kind: "complete", changes };
}

export function pendingRetargetChoice(
  ctx: RetargetContext,
  path: readonly number[],
  answers: FabTargetMap,
): RetargetChoice | null {
  if ("targeted-layer" in ctx.layer.bindings) {
    const plan = effectRetargetPlan(ctx, path, answers);
    return plan.kind === "choice" ? plan.choice : null;
  }
  if (answers[path.join(".")]) return null;
  const candidates = attackAlternatives(ctx).map((candidate): FabTargetCandidate => ({
    instanceId: candidate.targetId,
    label: candidate.label,
    target:
      candidate.target.kind === "hero"
        ? { kind: "player", playerId: candidate.target.playerId }
        : { kind: "object", ref: candidate.target.ref },
  }));
  return candidates.length > 1 ? { path, candidates } : null;
}

function attackAlternatives(
  ctx: Pick<ProposalContext, "state" | "layer">,
): readonly FabAttackTargetCandidate[] {
  const live = liveAttackToRetarget(ctx);
  if (!live) return [];
  const quote = quoteFabAttackTargets(ctx.state, {
    actorId: live.actorId,
    attackInstanceId: live.attackInstanceId,
  });
  if (!quote.allowed) return [];
  return quote.candidates.filter(
    (candidate) => !sameDeclaredTarget(candidate.target, live.current),
  );
}

/**
 * CR 1.8.5f — choose new targets for the source that armed this layer.
 * Empty alternatives leave the original target unmodified. A unique
 * remaining legal target is determined (1.8.6c).
 */
export function proposeChooseNewTargets(
  ctx: ProposalContext,
  effect: FabEffect & { type: "choose-new-targets" },
): FabEffectProposalResult {
  if ("targeted-layer" in ctx.layer.bindings) {
    const plan = effectRetargetPlan(ctx, ctx.effectPath, ctx.effectTargets);
    if (plan.kind !== "complete")
      return unsupported(effect, "choose-new-targets requires a legal effect target");
    return {
      supported: true,
      events: plan.changes.map((data) => ({
        ...baseEvent(ctx.layer, ctx.processId),
        name: "retarget-layer",
        affected: [],
        data,
      })),
    };
  }
  const live = liveAttackToRetarget(ctx);
  if (!live) return { supported: true, events: [] };
  const alternatives = attackAlternatives(ctx);
  if (alternatives.length === 0) return { supported: true, events: [] };

  const key = ctx.effectPath.join(".");
  const selected = ctx.effectTargets[key];
  const chosen =
    alternatives.length === 1 && (!selected || selected.length === 0)
      ? alternatives[0]!.target
      : chosenAttackTarget(alternatives, selected);
  if (!chosen) return unsupported(effect, "choose-new-targets has no public target answer");

  return {
    supported: true,
    events: [
      {
        ...baseEvent(ctx.layer, ctx.processId),
        name: "retarget-attack",
        affected: [],
        data: {
          attackInstanceId: live.attackInstanceId,
          target: chosen,
          defendingPlayerId: attackTargetController(chosen),
        },
      },
    ],
  };
}

function liveAttackToRetarget(ctx: Pick<ProposalContext, "state" | "layer">): {
  readonly attackInstanceId: string;
  readonly actorId: string;
  readonly current: FabAttackTarget;
} | null {
  const link = ctx.state.combat?.activeLink;
  if (link) {
    const current = attackTargetFromLink(ctx.state, link.attackTargetRef);
    if (!current) return null;
    return {
      attackInstanceId: link.activeAttack.sourceObjectId,
      actorId: link.attackingPlayerId,
      current,
    };
  }
  const triggeringSourceId =
    ctx.layer.kind === "triggered" ? ctx.layer.triggeringEvent?.source?.instanceId : undefined;
  const attackLayer = ctx.state.rulesStack.find((layer) => {
    if (!("attackTarget" in layer) || !layer.attackTarget) return false;
    return triggeringSourceId ? layer.source.instanceId === triggeringSourceId : true;
  });
  if (!attackLayer || !("attackTarget" in attackLayer) || !attackLayer.attackTarget) return null;
  return {
    attackInstanceId: attackLayer.source.instanceId,
    actorId: attackLayer.controllerId,
    current: attackLayer.attackTarget,
  };
}

function attackTargetFromLink(
  state: ProposalContext["state"],
  ref: NonNullable<
    NonNullable<ProposalContext["state"]["combat"]>["activeLink"]
  >["attackTargetRef"],
): FabAttackTarget | null {
  if (ref.kind === "hero") return { kind: "hero", playerId: fabPlayerId(ref.playerId) };
  if (!state.objects[ref.ref.instanceId]) return null;
  return {
    kind: "permanent",
    ref: ref.ref,
    controllerId: fabPlayerId(ref.controllerIdAtDeclaration),
  };
}

function sameDeclaredTarget(candidate: FabAttackTarget, current: FabAttackTarget): boolean {
  if (candidate.kind === "hero" && current.kind === "hero") {
    return candidate.playerId === current.playerId;
  }
  if (candidate.kind === "hero" || current.kind === "hero") return false;
  return candidate.ref.instanceId === current.ref.instanceId;
}

function chosenAttackTarget(
  alternatives: readonly FabAttackTargetCandidate[],
  selected: readonly FabTargetRef[] | undefined,
): FabAttackTarget | null {
  if (!selected || selected.length !== 1) return null;
  const pick = selected[0]!;
  const match = alternatives.find((candidate) => {
    if (pick.kind === "player") {
      return candidate.kind === "hero" && candidate.target.kind === "hero"
        ? candidate.target.playerId === pick.playerId
        : false;
    }
    return candidate.kind !== "hero" && candidate.target.kind !== "hero"
      ? candidate.target.ref.instanceId === pick.ref.instanceId
      : false;
  });
  return match?.target ?? null;
}
