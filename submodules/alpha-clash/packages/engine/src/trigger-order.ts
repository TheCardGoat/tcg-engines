import { getDefinition } from "./state.ts";
import { opponentOf, type MatchState, type PendingChoice } from "./types.ts";

type TriggerOrder = NonNullable<Extract<PendingChoice, { kind: "modal" }>["triggerOrder"]>;

/** 603.3b/409.5: controllers choose APNAP; the non-active player's effects resolve first. */
export function continueTriggerOrdering(state: MatchState, selection: TriggerOrder): void {
  const orderedIds = [...selection.orderedIds];
  const controllers = [state.activePlayer, opponentOf(state.activePlayer)];
  for (const controller of controllers) {
    while (true) {
      const remaining = selection.batch.filter(
        (trigger) => trigger.controller === controller && !orderedIds.includes(trigger.id),
      );
      const candidates = remaining.filter((trigger) => {
        const order = trigger.resolutionOrder;
        return (
          !order ||
          !remaining.some(
            (other) =>
              other.resolutionOrder?.groupId === order.groupId &&
              other.resolutionOrder.index < order.index,
          )
        );
      });
      if (candidates.length > 1) {
        state.pendingChoices.push({
          id: `choice-${state.nextChoiceNumber++}`,
          kind: "modal",
          playerId: controller,
          sourceId: candidates[0].context.sourceId,
          prompt: "Choose the next of your simultaneous effects to resolve",
          options: candidates.map((trigger) => ({
            id: trigger.id,
            label: `${getDefinition(state, trigger.context.sourceId).name}: ${trigger.text}${
              trigger.context.eventAmount !== undefined
                ? ` (amount: ${trigger.context.eventAmount})`
                : ""
            }`,
            effects: [],
          })),
          triggerOrder: { batch: selection.batch, orderedIds },
        });
        return;
      }
      if (!candidates.length) break;
      orderedIds.push(candidates[0].id);
    }
  }
  const batchIds = new Set(selection.batch.map((trigger) => trigger.id));
  const placed = state.pendingTriggers.slice(0, state.placedTriggerCount);
  const extra = state.pendingTriggers
    .slice(state.placedTriggerCount)
    .filter((trigger) => !batchIds.has(trigger.id));
  const byId = new Map(selection.batch.map((trigger) => [trigger.id, trigger]));
  const ordered = controllers.flatMap((controller) =>
    orderedIds
      .flatMap((id) => {
        const trigger = byId.get(id);
        return trigger?.controller === controller ? [trigger] : [];
      })
      .reverse(),
  );
  state.pendingTriggers = [...placed, ...ordered, ...extra];
  state.placedTriggerCount = placed.length + ordered.length;
}
