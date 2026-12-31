import { cardLocation } from "@tcg/riftbound-tabletop";
import type { GameEvent, PlayerId } from "@tcg/riftbound-engine";
import type { RiftboundClientCardV1, RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { riftboundActionPresentations } from "./action-presentation";
import { projectedTransferContacts } from "./bot-presentation";

/** Cosmetic intermediate projection; never written into authoritative game state. */
export function preImpactTransfers(
  viewer: PlayerId,
  events: readonly GameEvent[],
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  revision: number,
) {
  const impact = events.findIndex(
    (event) => ["damage", "combatDamage"].includes(event.type) && (event.amount ?? 0) > 0,
  );
  if (impact <= 0) return null;
  return projectTransferPrefix(viewer, events.slice(0, impact), before, after, revision);
}

export function projectTransferPrefix(
  viewer: PlayerId,
  prefix: readonly GameEvent[],
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
  revision: number,
) {
  const actions = riftboundActionPresentations(prefix).filter((entry) =>
    ["transfer", "remove", "orient"].includes(entry.recipe),
  );
  if (!actions.length) return null;
  const ids = new Set(actions.map((entry) => `${revision}:${entry.eventId}`));
  const returning = new Set(
    prefix.filter((event) => event.type === "returned").map((event) => event.card),
  );
  const drawArrivals = new Map(
    before.players.map((player) => [
      player,
      (after.zoneOrder[`${player}:hand`] ?? []).filter(
        (id) => !(before.zoneOrder[`${player}:hand`] ?? []).includes(id) && !returning.has(id),
      ),
    ]),
  );
  const allocatedDraws = new Map<number, string | undefined>();
  const allocatedReturns = new Map<number, string | undefined>();
  for (const action of actions) {
    if (action.action === "draw")
      allocatedDraws.set(action.eventId, drawArrivals.get(action.player ?? "")?.shift());
    else if (action.card && returning.has(action.card)) {
      const owner = before.cards[action.card]?.ownerId;
      if (owner && owner !== viewer)
        allocatedReturns.set(action.eventId, drawArrivals.get(owner)?.shift());
    }
  }
  const contacts = projectedTransferContacts(prefix, before, after, revision)
    .filter((entry) => ids.has(entry.id))
    .map((entry) => {
      const action = actions.find((action) => `${revision}:${action.eventId}` === entry.id)!;
      return action.action === "draw"
        ? { ...entry, target: allocatedDraws.get(action.eventId) }
        : entry;
    });
  const drawTargets = new Map(
    contacts
      .filter((entry) =>
        actions.some(
          (action) => action.action === "draw" && `${revision}:${action.eventId}` === entry.id,
        ),
      )
      .map((entry) => [entry.id, entry.target]),
  );
  const reserved = new Set(drawTargets.values());
  const moved = new Set(contacts.flatMap((entry) => (entry.target ? [entry.target] : [])));
  const poses = new Map<string, RiftboundClientCardV1>();
  for (const action of actions) {
    if (!action.card) continue;
    const old = poses.get(action.card) ?? before.cards[action.card];
    const event = prefix.find((event) => event.sequence === action.eventId)!;
    if (event.type === "played" && event.arrival && after.cards[action.card]) {
      const arrival = event.arrival;
      const card = after.cards[action.card]!;
      const zone =
        event.location === "battlefield:0"
          ? "play"
          : event.location === "battlefield:1"
            ? "battlefieldTwo"
            : event.location === "battlefield:2"
              ? "battlefieldThree"
              : event.location === "p1:base" || event.location === "p2:base"
                ? "base"
                : card.zone;
      poses.set(card.id, {
        ...card,
        zone,
        locationId:
          zone === "base" && event.location
            ? event.location.split(":")[0]
            : (event.player ?? card.controllerId ?? card.ownerId),
        controllerId: event.player ?? card.controllerId,
        attachedTo: undefined,
        buff: arrival.buff,
        rotation: arrival.ready ? 0 : 90,
        mightOverride: arrival.might === undefined ? undefined : arrival.might - arrival.buff,
        counters: {
          damage: arrival.damage,
          stunned: arrival.stunned ? 1 : 0,
          empowered: arrival.empowered,
        },
      });
    } else if (old && event.type === "returned" && !old.token) {
      const own = old.ownerId === viewer;
      let count = before.zoneOrder[`${old.ownerId}:hand`]?.length ?? 0;
      while (
        reserved.has(`${old.ownerId}:hand:${count}`) ||
        before.cards[`${old.ownerId}:hand:${count}`] ||
        [...poses.values()].some((card) => card.id === `${old.ownerId}:hand:${count}`)
      )
        count++;
      poses.set(old.id, {
        id: own ? old.id : (allocatedReturns.get(action.eventId) ?? `${old.ownerId}:hand:${count}`),
        cardId: own ? old.cardId : "",
        ownerId: old.ownerId,
        zone: "hand",
        face: own ? "up" : "down",
        rotation: 0,
        position: { x: 0, y: 0 },
        counters: {},
      });
    } else if (old && (event.type === "readied" || event.type === "exhausted")) {
      poses.set(old.id, { ...old, rotation: event.type === "readied" ? 0 : 90 });
    } else if (old && ["moved", "recalled"].includes(event.type) && event.location) {
      const destination = event.location;
      const zone =
        destination === "battlefield:0"
          ? "play"
          : destination === "battlefield:1"
            ? "battlefieldTwo"
            : destination === "battlefield:2"
              ? "battlefieldThree"
              : destination === "p1:base" || destination === "p2:base"
                ? "base"
                : undefined;
      if (zone)
        poses.set(old.id, {
          ...old,
          zone,
          locationId:
            zone === "base" ? destination.split(":")[0] : (old.controllerId ?? old.ownerId),
        });
    } else {
      poses.delete(action.card);
    }
  }
  const cards = { ...before.cards };
  for (const id of moved) {
    if (poses.has(id)) {
      const pose = poses.get(id)!;
      if (pose.id !== id) delete cards[id];
      cards[pose.id] = pose;
    } else if (after.cards[id]) cards[id] = after.cards[id];
    else delete cards[id];
  }
  // An opponent's discard replaces an anonymous hand slot with a public card.
  // Remove only the number of slots confirmed by those accepted discard events.
  for (const action of actions) {
    if (action.action !== "discard" || !action.card || before.cards[action.card]) continue;
    const owner = after.cards[action.card]?.ownerId;
    const hidden = (before.zoneOrder[`${owner}:hand`] ?? []).find(
      (id) => cards[id]?.face === "down" && !(after.zoneOrder[`${owner}:hand`] ?? []).includes(id),
    );
    if (hidden) {
      moved.add(hidden);
      delete cards[hidden];
    }
  }
  const zoneOrder = Object.fromEntries(
    Object.entries(before.zoneOrder).map(([zone, order]) => [
      zone,
      order.filter((id) => {
        const pose = poses.get(id);
        return (
          !moved.has(id) ||
          (pose && pose.id === id && `${cardLocation(pose)}:${pose.zone}` === zone)
        );
      }),
    ]),
  );
  for (const [zone, order] of Object.entries(after.zoneOrder)) {
    const arrivals = order.filter((id) => moved.has(id) && !poses.has(id));
    if (arrivals.length) zoneOrder[zone] = [...(zoneOrder[zone] ?? []), ...arrivals];
  }
  for (const card of poses.values()) {
    const order = (zoneOrder[`${cardLocation(card)}:${card.zone}`] ??= []);
    if (!order.includes(card.id)) order.push(card.id);
  }
  for (const player of before.players) {
    const key = `${player}:hand`;
    if (!zoneOrder[key]) continue;
    const rank = new Map((after.zoneOrder[key] ?? []).map((id, index) => [id, index]));
    zoneOrder[key].sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity));
  }
  const board = {
    ...before,
    cards,
    zoneOrder,
    cardDefinitions: { ...before.cardDefinitions, ...after.cardDefinitions },
  };
  const sources = Object.fromEntries(
    [...poses].flatMap(([source, card]) => (source !== card.id ? [[card.id, source]] : [])),
  );
  return {
    contacts: projectedTransferContacts(prefix, before, board, revision)
      .filter((entry) => ids.has(entry.id))
      .map((entry) => ({
        ...entry,
        target: drawTargets.has(entry.id)
          ? drawTargets.get(entry.id)
          : entry.target
            ? (poses.get(entry.target)?.id ?? entry.target)
            : undefined,
      })),
    sources,
    ids,
    board,
  };
}

import { TransferSettlement } from "@tcg/simulator-presentation/effects";
import { ActionCueBatch } from "@tcg/simulator-presentation/audio/action-cue-batch";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import type { AutomatedFlightHints } from "./ManualCardFlights";

export function capturePreImpactTransfers(
  plan: NonNullable<ReturnType<typeof preImpactTransfers>>,
  capture: ((hints?: AutomatedFlightHints) => void) | null,
  play: (cue: SimulatorAudioCueId) => void,
  signal: AbortSignal,
  done: () => void,
) {
  if (!plan.contacts.length) {
    if (!signal.aborted) done();
    return;
  }
  const batches = new Map(
    [...new Set(plan.contacts.map((entry) => entry.renderer))].map((renderer) => [
      renderer,
      new ActionCueBatch(
        plan.contacts.filter((entry) => entry.renderer === renderer),
        play,
      ),
    ]),
  );
  const cancel = () => {
    barrier.cancel();
    batches.forEach((batch) => batch.cancel());
  };
  const barrier = new TransferSettlement(plan.contacts, () => {
    signal.removeEventListener("abort", cancel);
    if (!signal.aborted) done();
  });
  signal.addEventListener("abort", cancel, { once: true });
  if (signal.aborted) {
    cancel();
    return;
  }
  const callbacks = (renderer: string) => ({
    signal,
    onReady: (ids: readonly string[]) => {
      batches.get(renderer)?.ready(ids);
      barrier.ready(renderer, ids);
    },
    onLand: (id: string) => {
      batches.get(renderer)?.landed(id);
      barrier.landed(renderer, id);
    },
  });
  if (capture)
    capture({
      departures: [],
      arrivals: [],
      sources: plan.sources,
      ...callbacks("cards"),
      runes: { p1: callbacks("runes:p1"), p2: callbacks("runes:p2") },
      board: callbacks("board"),
    });
  else for (const renderer of batches.keys()) callbacks(renderer).onReady([]);
}
