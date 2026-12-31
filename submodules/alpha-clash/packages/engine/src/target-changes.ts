import type { AcEffect, AcTarget } from "@tcg/alpha-clash-types";
import { fireTriggers, resolveEffectTargets } from "./effects.ts";
import { getDefinition, logMove } from "./state.ts";
import {
  hasPluralTarget,
  collectChosenSelectorEntries,
  selectorAt,
} from "./target-declarations.ts";
import type { MatchState, PendingTrigger, StandbyItem, PlayerId } from "./types.ts";

type Slot = { index: number; target: AcTarget };
interface Frame {
  controller: PlayerId;
  sourceId: string;
  ids: readonly string[];
  slots: readonly Slot[];
  versions?: Readonly<Record<string, number>>;
  indexed?: Readonly<Record<number, number>>;
  distinct: boolean;
  sameController?: boolean;
  xValue?: number;
  context?: PendingTrigger["context"];
}

/** Keep the original mode, number of targets and order of distribution (113.7f, 113.8). */
function standbyFrame(state: MatchState, item: StandbyItem): Frame | undefined {
  const sourceId = item.cardId ?? item.sourceId;
  const ids = item.declaredTargetIds ?? [];
  if (!sourceId || !ids.length) return;
  const definition = item.cardId && getDefinition(state, item.cardId);
  let effects: readonly AcEffect[] = item.effects ?? [];
  if (
    !item.effects &&
    definition &&
    (definition.cardType === "action" ||
      (definition.cardType === "accessory" && definition.subtype === "trap"))
  ) {
    effects = definition.modes?.[item.modeIndex ?? -1]?.effects ?? definition.effects;
  }
  const slots: Slot[] = [];
  if (item.requiredTarget) {
    for (let index = 0; index < ids.length; index++)
      slots.push({ index, target: item.requiredTarget });
  }
  if (item.effectTargets) {
    let start = 0;
    for (const [n, effect] of effects.entries()) {
      if (item.effectTargets[n] === undefined) continue;
      for (const entry of collectChosenSelectorEntries([effect]))
        slots.push({
          index: entry.target.type === "declared" ? entry.index : start + entry.index,
          target: entry.target,
        });
      start += 1 + Number(!!item.effectHostTargets?.[n]);
    }
  } else slots.push(...collectChosenSelectorEntries(effects));
  const declaration =
    definition && definition.cardType === "action" ? definition.targetDeclaration : undefined;
  if (declaration)
    for (let index = 0; index < ids.length; index++) {
      const selector = selectorAt(declaration, index, ids.length);
      slots.push({ index, target: { ...selector, chosen: true } });
    }
  return {
    sourceId,
    controller: item.controller,
    ids,
    slots,
    versions: item.targetObjectVersions,
    indexed: item.targetObjectVersionsByIndex,
    distinct: !!declaration || !!item.requiredTarget,
    sameController: item.requireSameController,
    xValue: item.xValue,
  };
}
function triggerFrame(trigger: PendingTrigger): Frame {
  const context = trigger.context;
  return {
    controller: trigger.controller,
    sourceId: context.sourceId,
    ids: context.declaredTargetIds ?? [],
    slots: collectChosenSelectorEntries(trigger.ability.effects),
    versions: context.targetObjectVersions,
    indexed: context.targetObjectVersionsByIndex,
    distinct: hasPluralTarget(trigger),
    context,
    xValue: context.xValue,
  };
}
function targetingEvent(state: MatchState, id: string, frame: Frame, indices: readonly number[]) {
  const seen = new Set<string>();
  for (const index of indices) {
    const target = frame.ids[index],
      card = state.cards[target];
    if (
      card?.zone === "contender" &&
      card.controller === frame.controller &&
      !seen.has(target) &&
      state.cards[frame.sourceId] &&
      !frame.context
    ) {
      const definition = getDefinition(state, frame.sourceId);
      const version = frame.indexed?.[index] ?? frame.versions?.[target] ?? 0;
      if (
        definition.cardType === "action" &&
        definition.subtype !== "clash-buff" &&
        version === (card.objectVersion ?? 0)
      ) {
        seen.add(target);
        fireTriggers(
          state,
          {
            event: "targetedByFriendlyAction",
            sourceId: frame.sourceId,
            eventCardId: target,
            eventCardObjectVersion: version,
            effectController: frame.controller,
          },
          { state, playerId: frame.controller, sourceId: frame.sourceId, answeredStandbyId: id },
        );
      }
      continue;
    }
    if (
      !card ||
      seen.has(target) ||
      card.controller === frame.controller ||
      card.zone !== "clash" ||
      getDefinition(state, target).cardType !== "clash"
    )
      continue;
    const version = frame.indexed?.[index] ?? frame.versions?.[target] ?? 0;
    if (version !== (card.objectVersion ?? 0)) continue;
    seen.add(target);
    fireTriggers(
      state,
      {
        event: "targetedByOpponent",
        sourceId: frame.sourceId,
        eventCardId: target,
        eventCardObjectVersion: version,
        effectController: frame.controller,
      },
      { state, playerId: frame.controller, sourceId: frame.sourceId, answeredStandbyId: id },
    );
  }
}
export function enterStandby(state: MatchState, item: StandbyItem) {
  state.standby.push(item);
  const frame = standbyFrame(state, item);
  if (frame)
    targetingEvent(
      state,
      item.id,
      frame,
      frame.slots.map((slot) => slot.index),
    );
}
export function announceTriggerTargets(state: MatchState, trigger: PendingTrigger) {
  if (!trigger.context.declaredTargetIds?.length) return;
  const frame = triggerFrame(trigger);
  targetingEvent(
    state,
    trigger.id,
    frame,
    frame.slots.map((slot) => slot.index),
  );
}

/** 113.7a-e. Test the final declarations against the original controller's
 * selectors. A player changing one slot cannot borrow their own targets. */
export function targetChange(state: MatchState, id: string, old: string, version: number) {
  const itemIndex = state.standby.findIndex((entry) => entry.id === id);
  const item = state.standby[itemIndex];
  const triggerIndex = state.pendingTriggers.findIndex((entry) => entry.id === id);
  const trigger = state.pendingTriggers[triggerIndex];
  const frame = item ? standbyFrame(state, item) : trigger ? triggerFrame(trigger) : undefined;
  if (!frame) return;
  const slot = frame.ids.findIndex(
    (value, i) => value === old && (frame.indexed?.[i] ?? frame.versions?.[value] ?? 0) === version,
  );
  if (slot < 0 || !frame.slots.some((entry) => entry.index === slot)) return;
  const original = frame.ids;
  function replace(ids: readonly string[], next: string) {
    const result = [...ids];
    result[slot] = next;
    return result;
  }
  const candidates = Object.keys(state.cards).filter((next) => {
    if (next === old || (frame.distinct && original.includes(next))) return false;
    const declared = replace(original, next);
    if (
      frame.sameController &&
      new Set(declared.map((card) => state.cards[card]?.controller)).size > 1
    )
      return false;
    return frame.slots.every(({ target, index }) => {
      const targetId = declared[index];
      if (!targetId) return true;
      if (
        index !== slot &&
        frame.indexed?.[index] !== undefined &&
        frame.indexed[index] !== (state.cards[targetId]?.objectVersion ?? 0)
      )
        return false;
      const selector = target.type === "card" ? ({ ...target, chosen: true } as const) : target;
      return resolveEffectTargets(state, selector, {
        ...frame.context,
        state,
        sourceId: frame.sourceId,
        playerId: frame.controller,
        resolvedController: frame.controller,
        targetId,
        hostTargetId: declared[1],
        declaredTargetIds: declared,
        xValue: frame.xValue,
        targetObjectVersions: undefined,
        targetObjectVersionsByIndex: undefined,
      }).includes(targetId);
    });
  });
  return {
    candidates,
    change(next: string) {
      if (!candidates.includes(next)) return;
      const ids = replace(original, next);
      const objectVersion = state.cards[next].objectVersion ?? 0;
      const versions = { ...frame.versions, [next]: objectVersion };
      if (!ids.includes(old)) delete versions[old];
      const fields = {
        targetId: ids[0],
        hostTargetId: ids[1],
        declaredTargetIds: ids,
        targetObjectVersions: versions,
        targetObjectVersionsByIndex: { ...frame.indexed, [slot]: objectVersion },
      };
      if (item) {
        let ordinal = 0;
        const hosts = item.effectHostTargets?.slice();
        const effectTargets = item.effectTargets?.map((value, index) => {
          if (value === undefined) return undefined;
          const chosen = ids[ordinal++];
          if (hosts?.[index]) hosts[index] = ids[ordinal++];
          return chosen;
        });
        state.standby[itemIndex] = {
          ...item,
          ...fields,
          effectTargets,
          effectHostTargets: hosts,
          selectedCardIds: item.selectedCardIds ? replace(item.selectedCardIds, next) : undefined,
        };
      } else if (trigger) {
        state.pendingTriggers[triggerIndex] = {
          ...trigger,
          targetId: ids[0],
          context: { ...trigger.context, ...fields },
        };
      }
      logMove(state, {
        type: "effect.changeTarget",
        public: true,
        message: `The target changes to ${getDefinition(state, next).name}.`,
      });
      targetingEvent(
        state,
        id,
        { ...frame, ids, indexed: fields.targetObjectVersionsByIndex, versions },
        [slot],
      );
    },
  };
}
