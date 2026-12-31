import type { GameEvent, PlayerId } from "@tcg/riftbound-engine";
import { cardLocation } from "@tcg/riftbound-tabletop";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { riftboundActionPresentations, riftboundStatPairs } from "./action-presentation";
import { cardMight } from "./card-might";
import { projectTransferPrefix } from "./pre-impact-transfers";

type Board = RiftboundClientMatchStateV1;
export type OrderedImpactStage =
  | { kind: "transfer"; plan: NonNullable<ReturnType<typeof projectTransferPrefix>> }
  | { kind: "impact"; events: GameEvent[]; board: Board }
  | { kind: "feedback"; events: GameEvent[]; before: Board; board: Board };

const isHit = (event: GameEvent) =>
  ["damage", "combatDamage"].includes(event.type) && (event.amount ?? 0) > 0;
const statTypes = new Set([
  "buffed",
  "buffSpent",
  "mightChanged",
  "mightReduced",
  "healed",
  "stunned",
  "empowered",
  "disempowered",
]);
const relationTypes = new Set(["controlChanged", "attached", "detached"]);
const isPose = (event: GameEvent) =>
  ["moved", "recalled", "returned", "played", "readied", "exhausted"].includes(event.type) ||
  statTypes.has(event.type) ||
  relationTypes.has(event.type);

/** Public poses between hits cannot be reconstructed from the final board alone. */
export function orderedImpactPlan(
  viewer: PlayerId,
  events: readonly GameEvent[],
  before: Board,
  after: Board,
  revision: number,
) {
  const first = events.findIndex(isHit);
  const last = events.findLastIndex(isHit);
  if (first < 0) return null;
  const prefix = events.slice(0, last);
  const prefixMoves = prefix.filter((event) =>
    ["moved", "recalled", "returned", "played", "readied", "exhausted"].includes(event.type),
  );
  const repeatedMovement =
    new Set(prefixMoves.map((event) => event.card)).size < prefixMoves.length;
  if (
    !prefix.some((event) => statTypes.has(event.type) || relationTypes.has(event.type)) &&
    !repeatedMovement &&
    !events.slice(first + 1, last).some(isPose)
  )
    return null;
  const presentations = new Map(
    riftboundActionPresentations(events).map((entry) => [entry.eventId, entry]),
  );
  const statPairs = riftboundStatPairs(events);
  // Canonical deltas are measured since the previous engine observation, not
  // since the last cosmetic raw-token stage (including when clamped at zero).
  const observedMight = new Map(
    Object.values(before.cards).flatMap((card) => {
      const value = cardMight(card, before.cardDefinitions[card.cardId], before);
      return value === undefined ? [] : [[card.id, value] as const];
    }),
  );
  const transferIds = new Set(
    riftboundActionPresentations(events)
      .filter((entry) => ["transfer", "remove", "orient"].includes(entry.recipe))
      .map((entry) => entry.eventId),
  );
  const stages: OrderedImpactStage[] = [];
  const ownedIds = new Set<string>();
  let board = before;
  const concealedReturns = new Map<string, string>();
  let hits: GameEvent[] = [];
  const flush = () => {
    if (!hits.length) return;
    stages.push({ kind: "impact", events: hits, board });
    const cards = { ...board.cards };
    for (const hit of hits) {
      const card = hit.card ? cards[hit.card] : undefined;
      if (card)
        cards[card.id] = {
          ...card,
          counters: { ...card.counters, damage: (card.counters.damage ?? 0) + hit.amount! },
        };
    }
    board = { ...board, cards };
    hits = [];
  };
  for (const event of events.slice(0, last + 1)) {
    if (isHit(event)) {
      hits.push(event);
      continue;
    }
    if (relationTypes.has(event.type)) {
      flush();
      const prior = board;
      const old = event.card ? board.cards[event.card] : undefined;
      if (old?.face === "up") {
        const card = { ...old };
        if (event.type === "controlChanged" && event.player) {
          card.controllerId = event.player;
          if (["play", "battlefieldTwo", "battlefieldThree"].includes(card.zone))
            card.locationId = event.player;
        } else if (event.type === "attached" && event.source) {
          const host = board.cards[event.source];
          if (host?.face === "up") {
            card.attachedTo = host.id;
            card.zone = host.zone;
            card.locationId =
              host.zone === "base" ? cardLocation(host) : (card.controllerId ?? card.ownerId);
          }
        } else if (event.type === "detached") {
          card.attachedTo = undefined;
        }
        const destination = `${cardLocation(card)}:${card.zone}`;
        const zoneOrder = Object.fromEntries(
          Object.entries(board.zoneOrder).map(([key, ids]) => [
            key,
            key === destination ? [...ids] : ids.filter((id) => id !== card.id),
          ]),
        );
        const order = (zoneOrder[destination] ??= []);
        if (!order.includes(card.id)) order.push(card.id);
        board = { ...board, cards: { ...board.cards, [card.id]: card }, zoneOrder };
      }
      stages.push({ kind: "feedback", events: [event], before: prior, board });
      ownedIds.add(`${revision}:${event.sequence}`);
      continue;
    }
    if (statTypes.has(event.type)) {
      // Own raw token/reduction observations too: filtering their canonical Might
      // event must not make arrival feedback reinterpret them as another cue.
      ownedIds.add(`${revision}:${event.sequence}`);
      flush();
      const prior = board;
      const old = event.card ? board.cards[event.card] : undefined;
      if (old?.face === "up") {
        const card = { ...old, counters: { ...old.counters } };
        const amount = event.amount ?? 0;
        switch (event.type) {
          case "buffed":
          case "buffSpent": {
            const delta = event.type === "buffed" ? amount : -amount;
            card.buff = Math.max(0, (card.buff ?? 0) + delta);
            const canonical = statPairs.get(event.sequence);
            if (
              canonical !== undefined &&
              canonical < event.sequence &&
              card.mightOverride !== undefined
            )
              card.mightOverride -= delta;
            break;
          }
          case "mightChanged": {
            const total = Math.max(0, (observedMight.get(card.id) ?? 0) + amount);
            observedMight.set(card.id, total);
            const priorTotal = cardMight(card, board.cardDefinitions[card.cardId], board) ?? total;
            card.counters.might = (card.counters.might ?? 0) + total - priorTotal;
            card.mightOverride = total - (card.buff ?? 0);
            break;
          }
          case "mightReduced":
            if (!statPairs.has(event.sequence) && card.mightOverride !== undefined)
              card.mightOverride -= amount;
            if (!statPairs.has(event.sequence))
              card.counters.might = (card.counters.might ?? 0) - amount;
            break;
          case "healed":
            card.counters.damage = Math.max(0, (card.counters.damage ?? 0) - amount);
            break;
          case "stunned":
            card.counters.stunned = 1;
            break;
          case "empowered":
            card.counters.empowered = (card.counters.empowered ?? 0) + 1;
            break;
          case "disempowered":
            card.counters.empowered = Math.max(0, (card.counters.empowered ?? 0) - 1);
            break;
        }
        board = { ...board, cards: { ...board.cards, [card.id]: card } };
      }
      const presentation = presentations.get(event.sequence);
      if (presentation) {
        stages.push({
          kind: "feedback",
          events: [{ ...event, source: presentation.source }],
          before: prior,
          board,
        });
        ownedIds.add(`${revision}:${event.sequence}`);
      }
      continue;
    }
    if (!transferIds.has(event.sequence)) continue;
    const transfer = projectTransferPrefix(viewer, [event], board, after, revision);
    if (!transfer) continue;
    flush();
    // Rebuild after flushing damage so movement retains already-landed counters.
    const plan = projectTransferPrefix(viewer, [event], board, after, revision)!;
    // Keep the public-to-anonymous association local to this accepted sequence.
    // A subsequent play consumes that hand slot without persisting identity there.
    if (event.type === "played" && event.card) {
      const hidden = concealedReturns.get(event.card);
      if (hidden && board.cards[hidden]) {
        const cards = { ...plan.board.cards };
        delete cards[hidden];
        plan.board = {
          ...plan.board,
          cards,
          zoneOrder: Object.fromEntries(
            Object.entries(plan.board.zoneOrder).map(([key, ids]) => [
              key,
              ids.filter((id) => id !== hidden),
            ]),
          ),
        };
        plan.sources[event.card] = hidden;
        concealedReturns.delete(event.card);
      }
    }
    for (const [arrival, source] of Object.entries(plan.sources)) {
      if (event.type === "returned") concealedReturns.set(source, arrival);
    }
    stages.push({ kind: "transfer", plan });
    for (const id of plan.ids) ownedIds.add(id);
    board = plan.board;
    if (event.type === "played" && event.card && event.arrival?.might !== undefined)
      observedMight.set(event.card, event.arrival.might);
  }
  flush();
  return { stages, ownedIds };
}
