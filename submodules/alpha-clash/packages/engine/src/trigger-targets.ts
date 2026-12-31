import { announceTriggerTargets } from "./target-changes.ts";
import type { AcEffect, AcTarget } from "@tcg/alpha-clash-types";
import {
  collectChosenCostSelectorEntries,
  hasPluralTarget,
  collectChosenSelectorEntries,
} from "./target-declarations.ts";
import { resolveEffectTargets, modeCanMakeRequiredMove, fireTriggers } from "./effects.ts";
import { logMove, targetingCost } from "./state.ts";
import { canPayCost, payCost } from "./resources.ts";
import type { MatchState, PendingTrigger } from "./types.ts";

/** 603.3d/601.1c: declare the ordinary chosen-selector slots before any trigger resolves. */
export function declareTriggerTargets(state: MatchState): void {
  for (let position = 0; position < state.placedTriggerCount; position++) {
    let trigger = state.pendingTriggers[position];
    if (trigger.targetsDeclared) continue;
    const effectIndex = trigger.ability.effects.findIndex(
      (effect) => effect.type === "chooseOne" && !effect.duringResolution,
    );
    const modal = trigger.ability.effects[effectIndex];
    if (modal?.type === "chooseOne") {
      const options = modal.options.flatMap((option, index) => {
        if (!modeCanMakeRequiredMove(option, { ...trigger.context, state }, true)) return [];
        const entries = collectChosenSelectorEntries(option.effects);
        const slots = [...new Set(entries.map((entry) => entry.index))];
        const legal = slots.every((slot) => {
          const selectors = entries
            .filter((entry) => entry.index === slot)
            .map((entry) => entry.target);
          return (
            isOptionalSlot(selectors) || candidatesFor(state, trigger, selectors, slot).length > 0
          );
        });
        return legal ? [{ id: String(index), label: option.label, effects: option.effects }] : [];
      });
      if (!options.length) {
        state.pendingTriggers.splice(position, 1);
        state.placedTriggerCount -= 1;
        position -= 1;
        logMove(state, {
          type: "trigger.illegal",
          playerId: trigger.controller,
          public: true,
          message: `The triggered effect is removed because it has no legal mode: ${trigger.text}`,
        });
        continue;
      }
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "modal",
        playerId: trigger.controller,
        sourceId: trigger.context.sourceId,
        prompt: modal.prompt ?? `Declare a mode for ${trigger.text}`,
        options,
        triggerMode: { triggerId: trigger.id, effectIndex },
      });
      return;
    }
    const entries = [
      ...collectChosenCostSelectorEntries(trigger.ability.cost),
      ...collectChosenSelectorEntries(trigger.ability.effects),
    ];
    const slots = [...new Set(entries.map((entry) => entry.index))].sort((a, b) => a - b);
    for (const slot of slots) {
      if (trigger.context.declaredTargetIds?.[slot] || trigger.omittedTargetSlots?.includes(slot))
        continue;
      const selectors = entries
        .filter((entry) => entry.index === slot)
        .map((entry) => entry.target);
      const candidates = candidatesFor(state, trigger, selectors, slot);
      const optional = isOptionalSlot(selectors);
      if (optional && !candidates.length) {
        resolveTriggerTarget(state, trigger.id, slot);
        trigger = state.pendingTriggers[position];
        continue;
      }
      if (!candidates.length) {
        state.pendingTriggers.splice(position, 1);
        state.placedTriggerCount -= 1;
        position -= 1;
        logMove(state, {
          type: "trigger.illegal",
          playerId: trigger.controller,
          public: true,
          message: `The triggered effect is removed because it has no legal target: ${trigger.text}`,
        });
        break;
      }
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "target",
        ...(optional ? { optional: true as const } : {}),
        playerId: trigger.controller,
        sourceId: trigger.context.sourceId,
        prompt: `Declare target ${slot + 1} for ${trigger.text}`,
        candidates,
        effects: [],
        triggerTarget: { triggerId: trigger.id, slot },
      });
      return;
    }
    if (state.pendingTriggers[position] === trigger) {
      const total = targetingCost(
        state,
        trigger.controller,
        slots.map((index) => trigger.context.declaredTargetIds?.[index]),
      );
      const isVoid = trigger.ability.trigger.event === "banished" && !trigger.ability.observer;
      const voidCost = trigger.ability.voidCost;
      if (isVoid && voidCost && !trigger.voidPaid) {
        if (
          !canPayCost(state, trigger.controller, { ...voidCost, total: voidCost.total + total })
        ) {
          state.pendingTriggers.splice(position, 1);
          state.placedTriggerCount--;
          position--;
          continue;
        }
        state.pendingChoices.push({
          id: `choice-${state.nextChoiceNumber++}`,
          kind: "option",
          playerId: trigger.controller,
          sourceId: trigger.context.sourceId,
          prompt: `Pay for ${trigger.text}?`,
          options: [
            { id: "yes", label: "Pay" },
            { id: "no", label: "Decline" },
          ],
          effects: [],
          cost: { kind: "resources", cost: voidCost },
          voidPayment: trigger.id,
        });
        return;
      }
      // Additional costs are paid at declaration. No partial payment for
      // an effect whose later mandatory slot has no legal target.
      if (total && payCost(state, trigger.controller, { total })) {
        state.pendingTriggers.splice(position, 1);
        state.placedTriggerCount--;
        position--;
        logMove(state, {
          type: "trigger.illegal",
          playerId: trigger.controller,
          public: true,
          message: "Cannot pay Shroud (704.38).",
        });
      } else {
        state.pendingTriggers[position] = { ...trigger, targetsDeclared: true };
        announceTriggerTargets(state, trigger);
        // 708.3. A copy retains the original mode and may declare its own targets.
        if (trigger.mayCopy) {
          state.pendingChoices.push({
            id: `choice-${state.nextChoiceNumber++}`,
            kind: "option",
            playerId: trigger.controller,
            sourceId: trigger.context.sourceId,
            prompt: "Copy this trigger and choose its targets? " + trigger.text,
            triggerCopy: trigger.id,
            options: [
              { id: "yes", label: "Copy" },
              { id: "no", label: "Decline" },
            ],
            effects: [],
          });
          return;
        }
        if (isVoid)
          fireTriggers(
            state,
            {
              event: "voidTriggered",
              sourceId: trigger.context.sourceId,
              effectController: trigger.controller,
            },
            { state, playerId: trigger.controller, sourceId: trigger.context.sourceId },
          );
      }
    }
  }
}

export function resolveTriggerTarget(
  state: MatchState,
  triggerId: string,
  slot: number,
  id?: string,
): void {
  const position = state.pendingTriggers.findIndex((trigger) => trigger.id === triggerId);
  if (position < 0) throw new Error("The declaring trigger is no longer pending");
  const trigger = state.pendingTriggers[position];
  if (id === undefined) {
    state.pendingTriggers[position] = {
      ...trigger,
      omittedTargetSlots: [...(trigger.omittedTargetSlots ?? []), slot],
    };
    return;
  }
  const declared = [...(trigger.context.declaredTargetIds ?? [])];
  declared[slot] = id;
  const version = state.cards[id]?.objectVersion ?? 0;
  const updated: PendingTrigger = {
    ...trigger,
    targetId: declared[0],
    context: {
      ...trigger.context,
      targetId: declared[0],
      hostTargetId: declared[1],
      declaredTargetIds: declared,
      targetObjectVersions: { ...trigger.context.targetObjectVersions, [id]: version },
      targetObjectVersionsByIndex: {
        ...trigger.context.targetObjectVersionsByIndex,
        [slot]: version,
      },
    },
  };
  state.pendingTriggers[position] = updated;
}

function isOptionalSlot(selectors: readonly AcTarget[]): boolean {
  return selectors.every((selector) => selector.type === "declared" && selector.optional);
}

function candidatesFor(
  state: MatchState,
  trigger: PendingTrigger,
  selectors: readonly AcTarget[],
  slot: number,
): string[] {
  return [...Object.keys(state.cards), "player-one", "player-two"].filter((id) => {
    const declared = [...(trigger.context.declaredTargetIds ?? [])];
    if (hasPluralTarget(trigger) && (declared.includes(id) || trigger.omittedTargetSlots?.length))
      return false;
    declared[slot] = id;
    const total = targetingCost(state, trigger.controller, declared);
    if (total && !canPayCost(state, trigger.controller, { total })) return false;
    return selectors.every((selector) =>
      resolveEffectTargets(state, selector, {
        ...trigger.context,
        state,
        targetId: id,
        declaredTargetIds: declared,
        targetObjectVersions: undefined,
        targetObjectVersionsByIndex: undefined,
      }).includes(id),
    );
  });
}

export function resolveTriggerMode(
  state: MatchState,
  triggerId: string,
  effectIndex: number,
  effects: readonly AcEffect[],
): void {
  const position = state.pendingTriggers.findIndex((trigger) => trigger.id === triggerId);
  if (position < 0) throw new Error("The declaring trigger is no longer pending");
  const trigger = state.pendingTriggers[position];
  state.pendingTriggers[position] = {
    ...trigger,
    ability: {
      ...trigger.ability,
      effects: [
        ...trigger.ability.effects.slice(0, effectIndex),
        ...effects,
        ...trigger.ability.effects.slice(effectIndex + 1),
      ],
    },
  };
}
