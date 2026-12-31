import { enterStandby } from "./target-changes.ts";
import type { AcEffect, AcTarget } from "@tcg/alpha-clash-types";
import type { EffectContext, MatchState, PendingChoice, StandbyItem } from "./types.ts";
import { getDefinition, logMove } from "./state.ts";
import { resolveEffectTargets } from "./effects.ts";
import { collectChosenSelectorEntries, selectorAt } from "./target-declarations.ts";

type CopySelection = NonNullable<Extract<PendingChoice, { kind: "target" }>["actionCopy"]>;

function targetIds(item: StandbyItem): string[] {
  const ids = [...(item.declaredTargetIds ?? (item.targetId ? [item.targetId] : []))];
  if (item.hostTargetId && ids.length < 2) ids[1] = item.hostTargetId;
  return ids;
}
function legalTargets(state: MatchState, selection: CopySelection, position: number): string[] {
  const slot = selection.slots[position];
  const ids = targetIds(selection.item);
  return Object.keys(state.cards).filter(
    (id) =>
      (state.cards[id].zone !== "standby" || state.standby.some((item) => item.cardId === id)) &&
      slot.selectors.every((selector) => {
        const declared = [...ids];
        declared[slot.index] = id;
        return resolveEffectTargets(state, selector, {
          state,
          playerId: selection.item.controller,
          resolvedController: selection.item.controller,
          sourceId: selection.item.cardId,
          targetId: id,
          declaredTargetIds: declared,
          hostTargetId: selection.item.hostTargetId,
          xValue: selection.item.xValue,
        }).includes(id);
      }),
  );
}
function distinctTargets(
  state: MatchState,
  item: StandbyItem & { readonly cardId: string },
): boolean {
  const definition = getDefinition(state, item.cardId);
  return definition.cardType === "action" && definition.targetDeclaration !== undefined;
}
function canFinish(
  state: MatchState,
  selection: CopySelection,
  position: number,
  used: ReadonlySet<string>,
): boolean {
  if (position >= selection.slots.length) return true;
  const old = targetIds(selection.item)[selection.slots[position].index];
  for (const id of new Set([old, ...legalTargets(state, selection, position)])) {
    if (used.has(id)) continue;
    if (canFinish(state, selection, position + 1, new Set([...used, id]))) return true;
  }
  return false;
}
export function continueActionCopy(state: MatchState, selection: CopySelection): void {
  if (selection.slotIndex >= selection.slots.length) {
    state.cards[selection.item.cardId].copyProposed = false;
    enterStandby(state, selection.item);
    logMove(state, {
      type: "effect.copy",
      playerId: selection.item.controller,
      message: `${state.players[selection.item.controller].name} copies ${getDefinition(state, selection.item.cardId).name}.`,
      public: true,
    });
    return;
  }
  const slot = selection.slots[selection.slotIndex];
  const ids = targetIds(selection.item);
  const distinct = distinctTargets(state, selection.item);
  const used = new Set(selection.slots.slice(0, selection.slotIndex).map((s) => ids[s.index]));
  const completable = (id: string) =>
    !distinct ||
    (!used.has(id) && canFinish(state, selection, selection.slotIndex + 1, new Set([...used, id])));
  const candidates = [
    ...(completable(ids[slot.index]) ? ["keep"] : []),
    ...legalTargets(state, selection, selection.slotIndex).filter(completable),
  ];
  state.pendingChoices.push({
    id: `choice-${state.nextChoiceNumber++}`,
    kind: "target",
    playerId: selection.item.controller,
    sourceId: selection.item.cardId,
    prompt: `Choose target ${slot.index + 1} for the copy of ${getDefinition(state, selection.item.cardId).name}, or keep the original target`,
    candidates,
    effects: [],
    actionCopy: selection,
  });
}
export function resolveActionCopyTarget(
  state: MatchState,
  selection: CopySelection,
  chosen: string,
): void {
  const slot = selection.slots[selection.slotIndex];
  let item = selection.item;
  if (chosen !== "keep") {
    const ids = targetIds(item);
    const old = ids[slot.index];
    ids[slot.index] = chosen;
    const versions = {
      ...item.targetObjectVersions,
      [chosen]: state.cards[chosen].objectVersion ?? 0,
    };
    if (!ids.includes(old)) delete versions[old];
    item = {
      ...item,
      targetId: ids[0],
      ...(item.hostTargetId && slot.index === 1 ? { hostTargetId: chosen } : {}),
      declaredTargetIds: ids,
      selectedCardIds: item.selectedCardIds?.map((id, index) =>
        index === slot.index ? chosen : id,
      ),
      targetObjectVersions: versions,
      targetObjectVersionsByIndex: {
        ...item.targetObjectVersionsByIndex,
        [slot.index]: state.cards[chosen].objectVersion ?? 0,
      },
    };
  }
  continueActionCopy(state, { ...selection, item, slotIndex: selection.slotIndex + 1 });
}
export function beginActionCopy(
  state: MatchState,
  originalId: string,
  ctx: EffectContext,
  chooseNewTargets: boolean,
): void {
  const original = state.standby.find((item) => item.cardId === originalId);
  const definition = getDefinition(state, originalId);
  if (!original || definition.cardType !== "action" || state.cards[originalId].zone !== "standby")
    return;
  const copyId = `action-copy-${state.nextInstanceNumber++}`;
  const definitionId = `definition-${copyId}`;
  state.definitions[definitionId] = { ...structuredClone(definition), id: definitionId };
  state.cards[copyId] = {
    instanceId: copyId,
    definitionId,
    owner: ctx.playerId,
    controller: ctx.playerId,
    zone: "standby",
    ready: true,
    faceDown: false,
    clashDamage: 0,
    phaseDamage: 0,
    temporaryMods: [],
    necroticMarked: false,
    counters: {},
    isActionCopy: true,
    copyProposed: true,
  };
  const modes = definition.modes;
  const effects: readonly AcEffect[] = structuredClone(
    original.effects ??
      (modes
        ? [
            ...(definition.modeCount && definition.modeCount > 1 ? definition.effects : []),
            ...(
              original.modeIndices ?? (original.modeIndex === undefined ? [] : [original.modeIndex])
            ).flatMap((index) => modes[index].effects),
          ]
        : definition.effects),
  );
  const item: StandbyItem & { readonly cardId: string } = {
    ...structuredClone(original),
    id: `standby-${state.nextStandbyNumber++}`,
    controller: ctx.playerId,
    cardId: copyId,
    paidResourceColors: [],
    playedFrom: undefined,
    sourceObjectVersion: 0,
    isActionCopy: true,
    effects,
  };
  const ids = targetIds(item);
  const capturedItem = {
    ...item,
    targetObjectVersionsByIndex:
      item.targetObjectVersionsByIndex ??
      Object.fromEntries(
        ids.map((id, index) => [
          index,
          item.targetObjectVersions?.[id] ?? state.cards[id].objectVersion ?? 0,
        ]),
      ),
  };
  const selectors = collectChosenSelectorEntries(effects);
  const slots = chooseNewTargets
    ? ids
        .map((_, index) => ({
          index,
          selectors: [
            ...(definition.targetDeclaration
              ? [
                  {
                    ...selectorAt(definition.targetDeclaration, index, ids.length),
                    chosen: true,
                  } satisfies AcTarget,
                ]
              : []),
            ...selectors.filter((entry) => entry.index === index).map((entry) => entry.target),
          ],
        }))
        .filter((slot) => slot.selectors.length > 0)
    : [];
  continueActionCopy(state, { item: capturedItem, slots, slotIndex: 0 });
}
