import type { FabEffect } from "@tcg/flesh-and-blood-types";
import type { ProposedEvent } from "../../events.ts";
import { reduceFabEventJournal } from "../../../kernel/event-journal.ts";
import type { FabRulesSnapshot } from "../../../kernel/transaction-kernel.ts";
import type { FabEffectProposalResult, ProposalContext } from "../shared.ts";
import {
  conditionHolds,
  layerWithEventBindings,
  layerWithTokenRecipient,
  liveReanchorBindings,
  proposedObjectResetCount,
  withObjectIncarnationOffset,
} from "../shared.ts";
import { proposeEffect } from "../propose-effect.ts";

/**
 * Sequence steps re-see intermediate state after prior steps so later
 * conditionals (e.g. Kavdaen "Then if a hero has less {h}…") evaluate against
 * post-resolution life, not the pre-layer snapshot alone.
 */
export function proposeSequence(
  ctx: ProposalContext,
  effect: FabEffect & { type: "sequence" },
): FabEffectProposalResult {
  const events: ProposedEvent[] = [];
  const eventGroups: (readonly ProposedEvent[])[] = [];
  let resolvingLayer = ctx.layer;
  let workingState: FabRulesSnapshot = ctx.state;
  let resetOffset = 0;
  for (const [index, step] of effect.steps.entries()) {
    // CR 6.4.7: a self-replacement step is consumed by the step it replaces
    // (look-ahead below) and never proposes its own events here.
    if (step.type === "self-replacement") continue;
    const stepCtx: ProposalContext = {
      ...ctx,
      state: withObjectIncarnationOffset(workingState, resetOffset),
      layer: resolvingLayer,
      effectPath: [...ctx.effectPath, index],
      targetPath: `${ctx.targetPath}:step-${index}`,
    };
    const effective = sequenceStepEffect(stepCtx.state, resolvingLayer, effect.steps, index);
    if (!effective) continue;
    const result = proposeEffect(stepCtx, effective);
    if (!result.supported) {
      // Unresolved "you may" must not drop earlier required steps in the same
      // sequence (Roiling Fissure: destroy aura, then you may destroy a Surge).
      if (effective.type === "optional") continue;
      return result;
    }
    events.push(...result.events);
    resetOffset += proposedObjectResetCount(result.events);
    const stepGroups = result.eventGroups ?? (result.events.length > 0 ? [result.events] : []);
    eventGroups.push(...stepGroups);
    resolvingLayer = layerWithEventBindings(resolvingLayer, result.events);
    if (effective.type === "create-token") {
      resolvingLayer = layerWithTokenRecipient(
        stepCtx.state,
        resolvingLayer,
        effective,
        stepCtx.targetPath,
        stepCtx.effectTargets,
        stepCtx.effectPath,
      );
    }
    if (result.events.length > 0) {
      const preview = reduceFabEventJournal(
        workingState,
        stepGroups.map((groupEvents, groupIndex) => ({
          eventGroupId: `${ctx.processId}:seq-preview-${index}-${groupIndex}`,
          required: true,
          events: [...groupEvents],
        })),
      );
      if (preview.committed) {
        workingState = preview.state;
        resetOffset = 0;
        // CR 6.4 / 8.5.3a: damage is dealt only after replacements commit a
        // positive packet. Proposal-time bindings cannot prove that fact: a
        // prevention may reduce the packet to zero and cancel the event. Keep
        // target facts from the proposal, but derive the dealt-damage latch
        // from the committed preview that later sequence conditionals observe.
        if (result.events.some((event) => event.name === "deal-damage")) {
          const dealtDamageToHero = preview.batches.some((batch) =>
            batch.events.some(
              (event) =>
                event.name === "deal-damage" &&
                "kind" in event.data.target &&
                event.data.target.kind === "hero" &&
                event.data.amount > 0,
            ),
          );
          let damageDealt = 0;
          const heroKeys = new Set<string>();
          for (const batch of preview.batches) {
            for (const event of batch.events) {
              if (event.name !== "deal-damage" || event.data.amount <= 0) continue;
              damageDealt += event.data.amount;
              const damageTarget = event.data.target;
              if ("kind" in damageTarget && damageTarget.kind === "hero") {
                heroKeys.add(damageTarget.playerId);
                continue;
              }
              if ("instanceId" in damageTarget) {
                const types = damageTarget.current?.typeBox?.types ?? [];
                if (types.includes("Hero")) {
                  heroKeys.add(
                    damageTarget.controllerId ?? damageTarget.ownerId ?? damageTarget.instanceId,
                  );
                }
              }
            }
          }
          resolvingLayer = {
            ...resolvingLayer,
            bindings: {
              ...resolvingLayer.bindings,
              "damage-dealt-this-way": damageDealt,
              "dealt-damage-to-hero": dealtDamageToHero ? "true" : "false",
              "heroes-dealt-damage-this-way-count": heroKeys.size,
            },
          };
        }
        resolvingLayer = {
          ...resolvingLayer,
          bindings: liveReanchorBindings(workingState, resolvingLayer.bindings),
        };
      }
    }
  }
  return { supported: true, events, eventGroups };
}

/** Select the instruction generated by a sequence step, including self-replacement. */
export function sequenceStepEffect(
  state: FabRulesSnapshot,
  layer: ProposalContext["layer"],
  steps: readonly FabEffect[],
  index: number,
): FabEffect | null {
  const step = steps[index];
  if (!step || step.type === "self-replacement") return null;
  const upcoming = steps[index + 1];
  // CR 6.4.7/6.4.7b: test the replacement when the preceding effect is
  // generated. The replacement instruction itself never generates events.
  if (
    upcoming?.type === "self-replacement" &&
    (!upcoming.condition || conditionHolds(state, layer, upcoming.condition))
  ) {
    return upcoming.modification;
  }
  return step;
}
