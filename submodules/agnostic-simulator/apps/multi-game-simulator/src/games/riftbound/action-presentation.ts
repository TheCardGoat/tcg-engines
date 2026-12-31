import type { GameEvent } from "@tcg/riftbound-engine";
import {
  ACTION_PRESENTATIONS,
  type PresentedAction,
} from "@tcg/simulator-presentation/action-recipes";

// Accepted engine events, not trigger names or inferred card text.
const actions: Readonly<Record<string, PresentedAction>> = {
  countered: "counter",
  shuffled: "shuffle",
  damage: "damage",
  combatDamage: "damage",
  damagePrevented: "preventDamage",
  draw: "draw",
  channel: "channel",
  played: "play",
  token: "summon",
  moved: "move",
  returned: "move",
  recalled: "move",
  recycled: "recycle",
  // Burn moves deck to trash; it is not a discard or a damage event.
  burned: "move",
  banished: "banish",
  discarded: "discard",
  killed: "destroy",
  buffed: "buff",
  buffSpent: "debuff",
  mightReduced: "debuff",
  healed: "heal",
  stunned: "statusApply",
  empowered: "statusApply",
  disempowered: "statusRemove",
  readied: "ready",
  exhausted: "exhaust",
  revealed: "reveal",
  controlChanged: "ownership",
  attached: "attach",
  detached: "detach",
  xpGained: "resourceGain",
  xpSpent: "resourceSpend",
};

/** Pair raw stat observations only with their uninterrupted resulting value. */
export function riftboundStatPairs(events: readonly GameEvent[]) {
  const pairs = new Map<number, number>();
  const next = new Map<string, number>();
  for (const event of events.toReversed()) {
    if (!event.card) continue;
    if (event.type === "mightChanged" && event.amount !== undefined) {
      next.set(event.card, event.sequence);
    } else if (["buffed", "buffSpent", "mightReduced"].includes(event.type)) {
      const canonical = next.get(event.card);
      if (canonical !== undefined) pairs.set(event.sequence, canonical);
    } else next.delete(event.card);
  }
  const previous = new Map<string, number>();
  for (const event of events) {
    if (!event.card) continue;
    if (event.type === "mightChanged" && event.amount !== undefined)
      previous.set(event.card, event.sequence);
    else if (["buffed", "buffSpent", "mightReduced"].includes(event.type)) {
      const canonical = previous.get(event.card);
      if (!pairs.has(event.sequence) && canonical !== undefined)
        pairs.set(event.sequence, canonical);
    } else previous.delete(event.card);
  }
  return pairs;
}

/** Keep event identity and order; playback may mix simultaneous voices. */
export function riftboundActionPresentations(events: readonly GameEvent[]) {
  const statPairs = riftboundStatPairs(events);
  const sources = new Map<number, string>();
  for (const event of events) {
    const canonical = statPairs.get(event.sequence);
    if (canonical !== undefined && event.source) sources.set(canonical, event.source);
  }
  return events.flatMap((event) => {
    if (event.type === "mightChanged" && event.amount === undefined) return [];
    // Token/reduction observations and the resulting value are one presentation beat.
    if (statPairs.has(event.sequence)) return [];
    const action =
      event.type === "mightChanged"
        ? (event.amount ?? 0) > 0
          ? "buff"
          : "debuff"
        : actions[event.type];
    if (!action) return [];
    if (
      event.amount === 0 ||
      (event.type !== "mightChanged" && event.amount !== undefined && event.amount < 0)
    )
      return [];
    return [
      {
        eventId: event.sequence,
        card: event.card,
        source: event.source ?? sources.get(event.sequence),
        amount: event.amount,
        mightDelta: event.type === "mightChanged" ? event.amount : undefined,
        player: event.player,
        deck: event.deck,
        action,
        ...ACTION_PRESENTATIONS[action],
      },
    ];
  });
}
