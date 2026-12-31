import {
  damageRanks,
  type combatDamagePlans,
  type CombatDamageEntry,
  type GameState,
  type PlayerId,
} from "@tcg/riftbound-engine";

export interface DamagePriorityChoice {
  kind?: "order";
  group: "Tank" | "Backline" | "Unit";
  damage: number;
  unitIds: readonly string[];
}

export interface DamagePriorityProgress {
  assigned: readonly string[];
  autoAssigned?: string;
  complete: boolean;
}

/** Build provisional positions in the native suggested order after the player's picks. */
export function pickDamagePriority(
  priority: DamagePriorityChoice,
  progress: DamagePriorityProgress | undefined,
  id: string,
): { order: string[]; progress: DamagePriorityProgress } | undefined {
  const previous = progress?.complete ? [] : (progress?.assigned ?? []);
  if (!priority.unitIds.includes(id) || previous.includes(id)) return;
  const picked = [...previous, id];
  const remaining = priority.unitIds.filter((other) => !picked.includes(other));
  const order = [...picked, ...remaining];
  if (priority.kind === "order" && remaining.length === 1)
    return { order, progress: { assigned: order, autoAssigned: remaining[0], complete: true } };
  return { order, progress: { assigned: picked, complete: priority.kind !== "order" } };
}

function sameOutcome(left: CombatDamageEntry, right: CombatDamageEntry) {
  return (
    left.damage === right.damage &&
    left.input === right.input &&
    left.defeat === right.defeat &&
    left.lethal === right.lethal
  );
}

/** Replace the editable slots, rejecting missing, repeated or unrelated unit IDs. */
export function reorderDamagePriority(
  order: readonly string[],
  ids: readonly string[],
  orderedIds: readonly string[],
): string[] | undefined {
  const editable = new Set(ids);
  if (
    new Set(order).size !== order.length ||
    editable.size !== ids.length ||
    orderedIds.length !== ids.length ||
    new Set(orderedIds).size !== ids.length ||
    !orderedIds.every((id) => editable.has(id)) ||
    !ids.every((id) => order.includes(id))
  )
    return;
  let position = 0;
  return order.map((id) => (editable.has(id) ? orderedIds[position++]! : id));
}

/** Keep fixed ranks out of the controls only when the editable rank preserves every engine outcome. */
export function damagePriorityChoice(
  state: GameState,
  viewerId: PlayerId,
  search: ReturnType<typeof combatDamagePlans>,
): DamagePriorityChoice | undefined {
  const { prompt } = state;
  const suggested = search.plans[0];
  if (
    prompt?.type !== "damage" ||
    prompt.player !== viewerId ||
    !search.complete ||
    search.automatic ||
    search.observesDamage ||
    suggested?.preview.status !== "ready" ||
    // Immune units can be omitted from engine plans and still have other legal placements.
    suggested.order.length !== prompt.targets.length
  )
    return;

  const ranks = new Map<string, number>();
  for (const id of prompt.targets) {
    const card = state.cards[id];
    const priorities = damageRanks(state, card, viewerId);
    if (
      priorities.length !== 1 ||
      card.nextDamagePreventions?.length ||
      card.damageDoublings?.length
    )
      return;
    ranks.set(id, priorities[0]!);
  }

  const reference = new Map(suggested.preview.entries.map((entry) => [entry.id, entry]));
  const changing = new Set<string>();
  const ready = [];
  for (const { order, preview } of search.plans) {
    if (preview.status !== "ready" || preview.remaining !== 0) return;
    for (const entry of preview.entries) {
      if (entry.input !== entry.damage || (entry.defeat !== "yes" && entry.defeat !== "no")) return;
      if (!sameOutcome(entry, reference.get(entry.id)!)) changing.add(entry.id);
    }
    ready.push({ order, entries: preview.entries });
  }
  if (changing.size < 2) return;

  const ids = suggested.order.filter((id) => changing.has(id));
  const rank = ranks.get(ids[0]!)!;
  // Keep the full editor for interactions between ranks or ambiguity inside the editable rank.
  if ([...ranks].some(([id, value]) => (value === rank) !== changing.has(id))) return;
  const nativeOrders = new Set(ready.map(({ order }) => JSON.stringify(order)));
  // Compare the actual per-ID receipts, including lethal and input, for every legal order.
  // Fixing other ranks must preserve each precise split. Choosing only the first unit is
  // sufficient when every permutation beginning with it has the same receipt.
  const orderReceipts = new Map<string, string>();
  const firstReceipts = new Map<string, string>();
  let needsOrder = false;
  for (const { order, entries } of ready) {
    const localOrder = order.filter((id) => changing.has(id));
    const fullOrder = reorderDamagePriority(suggested.order, ids, localOrder)!;
    if (!nativeOrders.has(JSON.stringify(fullOrder))) return;
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    const receipt = JSON.stringify(
      ids.map((id) => {
        const entry = byId.get(id)!;
        return [entry.input, entry.damage, entry.defeat, entry.lethal];
      }),
    );
    const key = JSON.stringify(localOrder);
    if (orderReceipts.has(key) && orderReceipts.get(key) !== receipt) return;
    orderReceipts.set(key, receipt);
    const first = localOrder[0]!;
    if (firstReceipts.has(first) && firstReceipts.get(first) !== receipt) needsOrder = true;
    firstReceipts.set(first, receipt);
  }

  return {
    ...(needsOrder ? { kind: "order" as const } : {}),
    group: rank === 0 ? "Tank" : rank === 2 ? "Backline" : "Unit",
    damage: ids.reduce((sum, id) => sum + reference.get(id)!.damage, 0),
    unitIds: ids,
  };
}
