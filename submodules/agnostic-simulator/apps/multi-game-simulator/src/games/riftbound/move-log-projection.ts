import type {
  RiftboundClientMatchStateV1,
  RiftboundClientMoveLogV1,
} from "@tcg/riftbound-tabletop";
import type { SimulatorCardReference, SimulatorEventLogEntry } from "@tcg/simulator-contract";

const COMBAT_ACTIONS = new Set(["assignDamage", "assignSplitDamage"]);
const ROUTINE_ACTIONS = new Set([
  "pass",
  "rune",
  "payEnergy",
  "payPower",
  "payEffect",
  "payEquip",
  "payDeathReplacement",
  "keepChoices",
]);

function tagsFor(action: string): SimulatorEventLogEntry["tags"] {
  if (COMBAT_ACTIONS.has(action)) return ["combat"];
  if (action === "activate") return ["ability"];
  return ["move"];
}

/** Move-log rows for the shared event-log panel: viewer-relative seats, card
 * references resolved against the client snapshot, and routine resource churn
 * demoted so the readable history stays about plays, moves, and combat. */
export function projectRiftboundMoveLog(
  state: RiftboundClientMatchStateV1,
  viewerId: string,
): SimulatorEventLogEntry[] {
  return (state.moveLog ?? []).map((entry) => ({
    id: `riftbound-move-${entry.sequence}`,
    turn: entry.turn,
    phase: "",
    seatId: entry.playerId === viewerId ? "player" : "opponent",
    timestamp: "",
    message: entry.text,
    sourceKey:
      entry.audience === "actor"
        ? `riftbound.move.${entry.action}.actor`
        : `riftbound.move.${entry.action}`,
    tags: tagsFor(entry.action),
    importance: ROUTINE_ACTIONS.has(entry.action) ? "routine" : "normal",
    cardRefs: cardReferences(state, entry),
  }));
}

function cardReferences(
  state: RiftboundClientMatchStateV1,
  entry: RiftboundClientMoveLogV1,
): SimulatorCardReference[] | undefined {
  if (!entry.cardIds?.length) return undefined;
  const refs: SimulatorCardReference[] = [];
  for (const id of entry.cardIds) {
    const card = state.cards[id];
    const definition = card ? state.cardDefinitions[card.cardId] : undefined;
    if (!definition) continue;
    refs.push({ entityId: id, definitionId: card?.cardId, name: definition.name });
  }
  return refs.length ? refs : undefined;
}
