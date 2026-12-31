import { cardMotionMs, cardStaggerMs, normalMotionScale } from "@tcg/simulator-runtime/animation";
import type { TransferContacts } from "./transfer-contacts";
import { getRiftboundCardName, riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import { RiftboundCardFace } from "./RiftboundCardFace";
import { useRiftboundPresentation } from "./card-localization";
import { RIFTBOUND_MAIN_DECK_BACK } from "./card-backs";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { useReducedMotion } from "@mantine/hooks";
import { CARD_PRESENTATION_LAYERS } from "@tcg/simulator-ui";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import {
  manualBranch,
  type RiftboundClientMatchActionInputV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { reportManualMotion, type ManualMotionEvent } from "./manual-motion-diagnostics";
import { battlefieldCard } from "./arena-layout";

const hasCardIdentity = (id: string) => Boolean(id) && id !== "hidden";

type Rect = { x: number; y: number; width: number; height: number };
export interface AutomatedFlightHints {
  departures: { id: string; zone: string; owner: string }[];
  arrivals: string[];
  replaceHand?: boolean;
  /** Public reveal metadata keyed by projected destination; never written onto a hand slot. */
  publicDraws?: Record<string, { card: string; cardId: string; sequence: number }>;
  inspectionRecycles?: readonly {
    player: string;
    count: number;
    sequence: number;
    drawSequence?: number;
  }[];
  /** Transient public departure mapped to an anonymous arrival; never stored on the card. */
  sources?: Readonly<Record<string, string>>;
  signal?: AbortSignal;
  runes?: Readonly<Record<string, TransferContacts>>;
  board?: TransferContacts;
  /** Automated semantic audio follows measured flight contacts. Manual feedback stays separate. */
  onReady?: (movingIds: readonly string[]) => void;
  onDrawStart?: (id: string) => void;
  onContact?: (id: string) => void;
  onLand?: (id: string) => void;
}
type Snapshot = {
  hints?: AutomatedFlightHints;
  state: RiftboundClientMatchStateV1;
  cards: Map<string, Rect>;
  piles: Map<string, Rect>;
  handSlots: Map<string, Rect[]>;
  deckFaces: Map<string, Rect>;
  action?: RiftboundClientMatchActionInputV1;
  draggedId?: string;
};
type Flight = {
  key: string;
  id: string;
  contactTarget?: string;
  signal?: AbortSignal;
  from: Rect;
  to: Rect;
  fromTurn: number;
  toTurn: number;
  entity: SimulatorEntity;
  flip: "open" | "close" | null;
  spawn: boolean;
  shuffle?: boolean;
  delay?: number;
  duration?: number;
  vanish?: boolean;
  placement?: boolean;
  discardReveal?: boolean;
  publicDraw?: boolean;
  inspectionRecycle?: { offset: number; hasDraw: boolean };
  stationaryReveal?: boolean;
  concealOnArrival?: boolean;
  onDrawStart?: (id: string) => void;
  onContact?: (id: string) => void;
  onLand?: (id: string) => void;
};
const flightKind = (flight: Flight): ManualMotionEvent["kind"] =>
  flight.vanish
    ? "card-removal"
    : flight.shuffle
      ? "pile-shuffle"
      : flight.flip
        ? "card-flip"
        : "card-transfer";
const board = (zone: string) =>
  ["base", "play", "battlefieldTwo", "battlefieldThree"].includes(zone);
const bounds = (node: Element): Rect => {
  const r = node.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};
/** The incoming slot has its own CSS entrance. Land at the resting edge. */
function handSlotBounds(node: Element): Rect {
  const rect = bounds(node);
  const slot = node.closest(".riftbound-flat-hand-card");
  if (!slot) return rect;
  const [, translateY] = getComputedStyle(slot).getPropertyValue("translate").split(" ");
  return { ...rect, y: rect.y - (parseFloat(translateY ?? "") || 0) };
}
const cardNode = (id: string) =>
  document.querySelector('[data-riftbound-card="' + CSS.escape(id) + '"]');
const handNode = (owner: string) => {
  const hand = document.querySelector('[data-riftbound-hand="' + CSS.escape(owner) + '"]');
  return hand ? (Array.from(hand.querySelectorAll("[data-riftbound-card]")).at(-1) ?? hand) : null;
};
const pileNode = (owner: string, zone: string) =>
  document.querySelector('[data-riftbound-pile="' + CSS.escape(owner + ":" + zone) + '"]');

/** Snapshot only at dispatch, never on every frame. Cross-layer moves use transform-only ghosts. */
export function useManualCardFlights(
  state: RiftboundClientMatchStateV1,
  readOnly: boolean,
  viewerId: string,
  spectating = false,
) {
  const { entityFor } = useRiftboundPresentation();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => setPortalTarget(document.body), []);
  const pending = useRef<Snapshot | null>(null);
  const epoch = useRef(0);
  const dragSource = useRef<{ id: string; rect: Rect } | null>(null);
  const captureDragSource = (id: string, rect: Rect) => {
    dragSource.current = { id, rect };
  };
  const [flights, setFlights] = useState<Flight[]>([]);
  const activeFlights = useRef(flights);
  activeFlights.current = flights;
  const detachAbort = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => detachAbort.current?.(), []);
  const startedDraws = useRef(new WeakSet<Flight>());
  const completedParts = useRef(new Map<string, Set<"pose" | "flip" | "settle">>());
  const [masked, setMasked] = useState<Set<string>>(new Set());
  const { settings } = useSimulatorSettings();
  const reduced = useReducedMotion();
  const animationsOff = settings.animationSpeed === "off";
  const duration = cardMotionMs("transfer", settings.animationSpeed) / 1000;
  const scale = normalMotionScale(settings.animationSpeed);
  const revealDuration = Math.max(1.35, duration * 3.4);
  const stagger = (index: number) => cardStaggerMs(index, settings.animationSpeed) / 1000;
  const capture = (
    action?: RiftboundClientMatchActionInputV1,
    automated = false,
    hints?: AutomatedFlightHints,
  ) => {
    if ((readOnly || reduced || animationsOff) && !automated) return;
    detachAbort.current?.();
    const signal = hints?.signal;
    if (signal) {
      const cancel = () => {
        ++epoch.current;
        pending.current = null;
        for (const flight of activeFlights.current)
          reportManualMotion(flight.key, flightKind(flight), "released");
        completedParts.current.clear();
        setFlights([]);
        setMasked(new Set());
      };
      signal.addEventListener("abort", cancel, { once: true });
      detachAbort.current = () => signal.removeEventListener("abort", cancel);
    }
    const cards = new Map<string, Rect>(),
      piles = new Map<string, Rect>(),
      handSlots = new Map<string, Rect[]>();
    document.querySelectorAll<HTMLElement>("[data-riftbound-card]").forEach((node) => {
      if (node.dataset.riftboundCard) {
        // A selected opening card is lifted above its slot. Launch from that
        // visible face so replacing it does not first snap down into the slot.
        const source =
          node.hasAttribute("data-opening-selected") || node.hasAttribute("data-native-selected")
            ? (node.querySelector(".riftbound-hand-face") ?? node)
            : node;
        cards.set(node.dataset.riftboundCard, bounds(source));
      }
    });
    const deckFaces = new Map<string, Rect>();
    document.querySelectorAll<HTMLElement>("[data-riftbound-pile]").forEach((node) => {
      if (node.dataset.riftboundPile) {
        const face = node.dataset.riftboundPile.endsWith(":deck")
          ? node.querySelector(".riftbound-zone-cards > *")
          : null;
        if (face) deckFaces.set(node.dataset.riftboundPile, bounds(face));
        piles.set(node.dataset.riftboundPile, bounds(node));
      }
    });
    for (const player of state.players) {
      const hand = handNode(player);
      if (hand) piles.set(`${player}:hand`, bounds(hand));
      const row = document.querySelector('[data-riftbound-hand="' + CSS.escape(player) + '"]');
      if (row)
        handSlots.set(
          player,
          Array.from(row.querySelectorAll("[data-riftbound-card]")).map(bounds),
        );
    }
    const draggedId = dragSource.current?.id;
    if (dragSource.current) cards.set(dragSource.current.id, dragSource.current.rect);
    dragSource.current = null;
    pending.current = { hints, state, cards, piles, handSlots, deckFaces, action, draggedId };
  };
  useLayoutEffect(() => {
    const token = ++epoch.current;
    const snapshot = pending.current;
    pending.current = null;
    // Presentation-only snapshots must not erase an in-flight accepted transfer.
    // Its abort signal and completion callbacks own that lifetime.
    if (
      !snapshot &&
      !readOnly &&
      !animationsOff &&
      activeFlights.current.some(
        (flight) =>
          flight.signal && !flight.signal.aborted && (!reduced || flight.stationaryReveal),
      )
    )
      return;
    if (
      readOnly ||
      animationsOff ||
      !snapshot ||
      (reduced && !Object.keys(snapshot.hints?.publicDraws ?? {}).length) ||
      snapshot.state === state ||
      document.hidden ||
      manualBranch(snapshot.state) !== manualBranch(state)
    ) {
      if (
        snapshot &&
        snapshot.state !== state &&
        !readOnly &&
        manualBranch(snapshot.state) === manualBranch(state)
      )
        snapshot.hints?.onReady?.([]);
      for (const f of flights) reportManualMotion(f.key, flightKind(f), "released");
      completedParts.current.clear();
      setFlights((current) => (current.length ? [] : current));
      setMasked((current) => (current.size ? new Set() : current));
      return;
    }
    const publicDraws = snapshot.hints?.publicDraws ?? {};
    const inspectionRecycles = reduced ? [] : (snapshot.hints?.inspectionRecycles ?? []);
    const drawSequences = new Set(Object.values(publicDraws).map((draw) => draw.sequence));
    const revealOrder = [
      ...new Set([
        ...drawSequences,
        ...inspectionRecycles.map((recycle) => recycle.drawSequence ?? recycle.sequence),
      ]),
    ].sort((a, b) => a - b);
    const candidates = Object.values(state.cards).filter((c) => {
      if (reduced) return !!publicDraws[c.id];
      // Baron has one continuous mesh entrance when its Pit appears. A second
      // HTML flight would land and disappear before that mesh reveals.
      const pit = battlefieldCard(state, "battlefieldThree");
      if (
        c.zone === "battlefieldThree" &&
        ["unl-147-219", "unl-147a-219", "unl-238-219"].includes(c.cardId) &&
        pit?.cardId === "unl-t01" &&
        pit.id !== battlefieldCard(snapshot.state, "battlefieldThree")?.id
      )
        return false;
      if (snapshot.hints?.arrivals.includes(c.id)) return true;
      const old = snapshot.state.cards[c.id];
      if (["deck", "runeDeck", "runes"].includes(c.zone))
        return !!old && old.zone !== "runes" && old.zone !== "runeDeck" && old.zone !== c.zone;
      if (old && ["runes", "runeDeck"].includes(old.zone)) return false;
      if (!old)
        return c.zone === "hand" || board(c.zone) || c.zone === "chain" || c.zone === "discard";
      if (old.face !== c.face || hasCardIdentity(old.cardId) !== hasCardIdentity(c.cardId))
        return true;
      return old.zone !== c.zone && !(board(old.zone) && board(c.zone));
    });
    const departures: { id: string; zone: string; owner: string }[] = [
      ...(reduced ? [] : (snapshot.hints?.departures ?? [])),
    ];
    const observedSources: string[] = [];
    const shuffles: { zone: string; owner: string }[] = [];
    if (snapshot.action?.type === "shuffle") {
      shuffles.push({ zone: snapshot.action.zone, owner: snapshot.action.ownerId });
    }
    if (snapshot.action?.type === "tabletop")
      for (const op of snapshot.action.operations) {
        if (op.kind === "move") observedSources.push(...op.sources.map((source) => source.id));
        if (op.kind === "extract") {
          observedSources.push(...op.cardIds);
          const inspection = snapshot.state.manual?.inspections[op.inspectionId];
          const returning = [
            ...(op.zone === "deck" ? op.cardIds : []),
            ...(op.recycleRemainder
              ? (inspection?.cards.filter((id) => !op.cardIds.includes(id)) ?? [])
              : []),
          ];
          for (const id of returning) {
            const old = snapshot.state.cards[id];
            if (old) departures.push({ id, zone: "deck", owner: old.ownerId });
          }
        }
        if (op.kind === "recycle_trash")
          for (const old of Object.values(snapshot.state.cards)) {
            if (old.ownerId === viewerId && old.zone === "discard")
              departures.push({ id: old.id, zone: "deck", owner: old.ownerId });
          }
        if (op.kind === "chain_resolve") {
          const entry = snapshot.state.manual?.chain.find((entry) => entry.id === op.id);
          const old = entry?.physicalCardId
            ? snapshot.state.cards[entry.physicalCardId]
            : undefined;
          if (old && (entry?.destination === "deck" || entry?.destination === "runeDeck"))
            departures.push({ id: old.id, zone: entry.destination, owner: old.ownerId });
        }
        if (op.kind === "move" && (op.zone === "deck" || op.zone === "runeDeck")) {
          for (const source of op.sources) {
            const old = snapshot.state.cards[source.id];
            if (old && old.zone !== "runes" && !state.cards[source.id])
              departures.push({ id: source.id, zone: op.zone, owner: old.ownerId });
          }
        }
        if (op.kind === "shuffle_pile") shuffles.push({ zone: op.zone, owner: viewerId });
        if (op.kind === "recycle_trash") shuffles.push({ zone: "deck", owner: viewerId });
      }
    if (
      !candidates.length &&
      !departures.length &&
      !shuffles.length &&
      !inspectionRecycles.length
    ) {
      snapshot.hints?.onReady?.([]);
      return;
    }
    setMasked(new Set(candidates.map((c) => c.id)));
    let frame = 0,
      handle = 0;
    const launch = () => {
      if (token !== epoch.current || snapshot.hints?.signal?.aborted) return;
      // Board targets project their new screen bounds on the render frame.
      // A reveal can keep its DOM node while moving to a different board zone.
      frame++;
      if (
        frame <= 2 ||
        (frame <= 5 && candidates.some((c) => !cardNode(c.id) && !pileNode(c.ownerId, c.zone)))
      ) {
        handle = requestAnimationFrame(launch);
        return;
      }
      const created: Flight[] = [];
      const replacementDuration = duration * 2;
      const redrawDelay = snapshot.hints?.replaceHand
        ? replacementDuration + stagger(departures.length - 1) + 0.18 * scale
        : 0;
      for (const departure of departures) {
        const old = snapshot.state.cards[departure.id]!,
          from = snapshot.cards.get(old.id),
          node = pileNode(departure.owner, departure.zone);
        if (from && (node || departure.zone === "removed"))
          created.push({
            key: "return:" + String(state.manual?.revision) + ":" + old.id,
            id: old.id,
            contactTarget: `departure:${old.id}`,
            from,
            to: node ? bounds(node) : from,
            fromTurn: snapshot.draggedId === old.id ? 0 : board(old.zone) ? old.rotation : 0,
            toTurn: 0,
            entity: entityFor(old, snapshot.state, hasCardIdentity(old.cardId)),
            flip: departure.zone === "removed" ? null : old.face === "up" ? "close" : null,
            vanish: departure.zone === "removed",
            spawn: false,
            duration: snapshot.hints?.replaceHand ? replacementDuration : undefined,
            delay: snapshot.hints?.replaceHand
              ? stagger(departures.indexOf(departure))
              : snapshot.hints?.arrivals.length
                ? duration + 0.08 * scale
                : 0,
          });
      }
      for (const shuffle of shuffles) {
        const node = pileNode(shuffle.owner, shuffle.zone);
        if (!node) continue;
        const r = bounds(node),
          sample = Object.values(state.cards).find(
            (c) => c.ownerId === shuffle.owner && c.zone === shuffle.zone,
          );
        if (!sample) continue;
        for (let i = 0; i < 3; i++)
          created.push({
            key: "shuffle:" + String(state.manual?.revision) + ":" + i,
            id: "shuffle-" + i,
            from: r,
            to: r,
            fromTurn: 0,
            toTurn: 0,
            entity: entityFor(sample, state, false),
            flip: null,
            spawn: false,
            shuffle: true,
          });
      }
      const remainingSources = [...new Set(observedSources)];
      const departingHiddenHands = new Map(
        state.players.map((owner) => [
          owner,
          Object.values(snapshot.state.cards).filter(
            (old) =>
              old.ownerId === owner &&
              old.zone === "hand" &&
              old.face === "down" &&
              !state.cards[old.id],
          ),
        ]),
      );
      for (const recycle of inspectionRecycles) {
        const from = snapshot.deckFaces.get(recycle.player + ":deck");
        const bottom = pileNode(recycle.player, "deck")?.querySelector(".riftbound-zone-cards");
        const sample = Object.values(snapshot.state.cards).find(
          (card) => card.ownerId === recycle.player && card.zone === "deck",
        );
        if (!from || !bottom || !sample) continue;
        const to = bounds(bottom);
        const hasDraw =
          recycle.drawSequence !== undefined && drawSequences.has(recycle.drawSequence);
        const beat = recycle.drawSequence ?? recycle.sequence;
        for (let index = 0; index < recycle.count; index++) {
          const distance = Math.floor(index / 2) + 1;
          const offset =
            hasDraw || recycle.count % 2 === 0
              ? (index % 2 === 0 ? -1 : 1) * (hasDraw ? distance : distance - 0.5)
              : index === 0
                ? 0
                : (index % 2 === 0 ? 1 : -1) * Math.ceil(index / 2);
          const id = `inspection-recycle:${recycle.sequence}:${index}`;
          created.push({
            key: id,
            id,
            from,
            to: { ...to, y: to.y + Math.min(12, to.height * 0.15) },
            fromTurn: 0,
            toTurn: 0,
            entity: entityFor(sample, snapshot.state, false),
            flip: null,
            spawn: false,
            inspectionRecycle: { offset, hasDraw },
            delay: revealOrder.indexOf(beat) * revealDuration,
          });
        }
      }
      let drawIndex = 0;
      for (const c of candidates) {
        const hiddenHand =
          !snapshot.state.cards[c.id] && c.zone !== "hand"
            ? departingHiddenHands.get(c.ownerId)?.shift()
            : undefined;
        const incoming = snapshot.hints?.arrivals.includes(c.id);
        const sourceId = incoming
          ? undefined
          : (snapshot.hints?.sources?.[c.id] ??
            (snapshot.state.cards[c.id]
              ? c.id
              : (hiddenHand?.id ??
                remainingSources.find((id) => {
                  const old = snapshot.state.cards[id];
                  return (
                    old &&
                    hasCardIdentity(old.cardId) &&
                    old.cardId === c.cardId &&
                    old.ownerId === c.ownerId
                  );
                }))));
        const sourceIndex = sourceId ? remainingSources.indexOf(sourceId) : -1;
        if (sourceIndex >= 0) remainingSources.splice(sourceIndex, 1);
        const old = sourceId ? snapshot.state.cards[sourceId] : undefined;
        const node =
          cardNode(c.id) ??
          pileNode(c.ownerId, c.zone) ??
          (c.zone === "hand" ? handNode(c.ownerId) : null);
        if (!node) continue;
        // New hand nodes can still be in a layout projection when flights are
        // planned. Replace into the original, unlifted slots instead of saving
        // that temporary position and jumping at the ghost-to-card handoff.
        const row =
          snapshot.hints?.replaceHand && incoming && c.zone === "hand"
            ? document.querySelector('[data-riftbound-hand="' + CSS.escape(c.ownerId) + '"]')
            : null;
        const slot = row
          ? Array.from(row.querySelectorAll("[data-riftbound-card]")).indexOf(node)
          : -1;
        const to =
          snapshot.handSlots.get(c.ownerId)?.[slot] ??
          (c.zone === "hand" ? handSlotBounds(node) : bounds(node));
        const publicDraw = publicDraws[c.id];
        const deck = snapshot.deckFaces.get(c.ownerId + ":deck");
        const from =
          (publicDraw && deck) ||
          (c.token && !old
            ? to
            : ((incoming ? undefined : snapshot.cards.get(sourceId ?? c.id)) ??
              (hiddenHand ? snapshot.piles.get(c.ownerId + ":hand") : undefined) ??
              snapshot.piles.get(c.ownerId + ":deck") ??
              to));
        const inspected =
          !!sourceId &&
          Object.values(snapshot.state.manual?.inspections ?? {}).some(
            (inspection) => inspection.actorId === viewerId && inspection.cards.includes(sourceId),
          );
        const faceChanged =
          !!old &&
          ((inspected ? "up" : old.face) !== c.face ||
            hasCardIdentity(old.cardId) !== hasCardIdentity(c.cardId));
        const showFront = hasCardIdentity(c.cardId) && c.zone !== "deck" && c.zone !== "runeDeck";
        const front = showFront
          ? { ...c, face: "up" as const }
          : old && hasCardIdentity(old.cardId)
            ? { ...old, face: "up" as const }
            : c;
        const drawing = !old && c.zone === "hand" && !snapshot.hints?.replaceHand;
        const catalog = publicDraw && riftboundCardsByCanonicalId.get(publicDraw.cardId);
        const entity = publicDraw
          ? entityFor(
              { ...c, cardId: publicDraw.cardId, face: "up" },
              catalog && !state.cardDefinitions[publicDraw.cardId]
                ? {
                    ...state,
                    cardDefinitions: {
                      ...state.cardDefinitions,
                      [publicDraw.cardId]: {
                        name: getRiftboundCardName(publicDraw.cardId, catalog.name),
                        cardType: catalog.cardType,
                        domains: [...catalog.domains],
                        tags: [...catalog.tags],
                        effectText: catalog.effectTextPlain,
                        rulesText: catalog.rulesTextPlain ?? catalog.effectTextPlain,
                        energy: catalog.energy,
                        power: catalog.power,
                        might: catalog.might,
                        imageUrl: catalog.printings[0]?.imageUrl,
                      },
                    },
                  }
                : state,
            )
          : entityFor(front, state, showFront || (!!old && hasCardIdentity(old.cardId)));
        created.push({
          publicDraw: !!publicDraw,
          stationaryReveal: !!publicDraw && reduced,
          concealOnArrival: !!publicDraw && c.face === "down",
          onDrawStart: drawing && !reduced ? snapshot.hints?.onDrawStart : undefined,
          key: String(state.manual?.revision) + ":" + c.id,
          id: c.id,
          from,
          to,
          fromTurn: snapshot.draggedId === sourceId ? 0 : old && board(old.zone) ? old.rotation : 0,
          toTurn: board(c.zone) ? c.rotation : 0,
          entity,
          flip: publicDraw
            ? reduced
              ? null
              : "open"
            : faceChanged
              ? c.face === "up" && hasCardIdentity(c.cardId)
                ? "open"
                : "close"
              : !old && c.zone === "hand" && c.face === "up"
                ? "open"
                : null,
          spawn: !old && !!c.token,
          placement: !!snapshot.hints?.onContact && old?.zone === "hand" && board(c.zone),
          discardReveal: c.zone === "discard" && (old?.zone === "hand" || !!hiddenHand),
          duration: snapshot.hints?.replaceHand && incoming ? replacementDuration : undefined,
          delay: publicDraw
            ? revealOrder.indexOf(publicDraw.sequence) * revealDuration
            : snapshot.hints?.replaceHand && incoming
              ? redrawDelay + stagger(snapshot.hints.arrivals.indexOf(c.id))
              : drawing
                ? stagger(drawIndex++)
                : 0,
        });
      }
      for (const flight of created) {
        flight.onContact = snapshot.hints?.onContact;
        flight.onLand = snapshot.hints?.onLand;
        flight.signal = snapshot.hints?.signal;
      }
      const transfers = created.filter((flight) => !flight.inspectionRecycle);
      snapshot.hints?.onReady?.(transfers.map((flight) => flight.contactTarget ?? flight.id));
      setFlights((current) => [
        ...current.filter((f) => !created.some((c) => c.id === f.id)),
        ...created,
      ]);
      setMasked(new Set(transfers.filter((f) => !f.shuffle).map((f) => f.id)));
    };
    launch();
    return () => {
      cancelAnimationFrame(handle);
    };
  }, [state, readOnly, reduced, animationsOff, viewerId]);
  const finish = (key: string) => {
    completedParts.current.delete(key);
    const id = flights.find((f) => f.key === key)?.id;
    setFlights((current) => current.filter((f) => f.key !== key));
    if (id)
      setMasked((current) => {
        const next = new Set(current);
        if (!flights.some((f) => f.id === id && f.key !== key)) next.delete(id);
        return next;
      });
  };
  const completePart = (flight: Flight, part: "pose" | "flip" | "settle") => {
    if (flight.signal?.aborted) return;
    const done = completedParts.current.get(flight.key) ?? new Set<"pose" | "flip" | "settle">();
    if (done.has(part)) return;
    done.add(part);
    if (flight.placement && part === "pose") flight.onContact?.(flight.id);
    completedParts.current.set(flight.key, done);
    // A stationary outer div can complete immediately while its face is still
    // flipping. Keep the ghost and its board mask until both animations finish.
    if (
      (flight.placement && !done.has("settle")) ||
      !done.has("pose") ||
      (flight.flip && !done.has("flip"))
    )
      return;
    if (!flight.inspectionRecycle) flight.onLand?.(flight.contactTarget ?? flight.id);
    reportManualMotion(flight.key, flightKind(flight), "settled");
    finish(flight.key);
  };
  return {
    capture,
    captureDragSource,
    clearDragSource: () => {
      dragSource.current = null;
    },
    flyingCards: new Set(
      flights.filter((f) => !f.shuffle && !f.inspectionRecycle).map((f) => f.id),
    ),
    masked,
    layer:
      portalTarget === null
        ? null
        : createPortal(
            <div
              className="riftbound-card-flight-layer"
              style={{ zIndex: CARD_PRESENTATION_LAYERS.held }}
            >
              <style>
                {[...masked]
                  .map(
                    (id) =>
                      '[data-riftbound-card="' +
                      CSS.escape(id) +
                      '"]{opacity:0!important;pointer-events:none!important}',
                  )
                  .join("\n")}
              </style>
              {flights.map((f, index) => {
                const aspect = f.entity.imageAspectRatio ?? 744 / 1039;
                const sourceHeight = f.fromTurn % 180 === 90 ? f.from.width : f.from.height;
                const targetHeight = f.toTurn % 180 === 90 ? f.to.width : f.to.height;
                // Rasterize at the larger endpoint and only scale down. A deck-
                // sized texture enlarged into the hand becomes visibly blurred.
                const revealHeight = Math.min(280, window.innerHeight * 0.42);
                const recycle = f.inspectionRecycle;
                const centerReveal = f.discardReveal || f.publicDraw || recycle;
                const height = Math.max(
                  sourceHeight,
                  targetHeight,
                  centerReveal ? revealHeight : 0,
                );
                const width = height * aspect;
                const targetX = f.to.x + f.to.width / 2 - width / 2,
                  targetY = f.to.y + f.to.height / 2 - height / 2;
                const sourceX = f.from.x + f.from.width / 2 - width / 2;
                const sourceY = f.from.y + f.from.height / 2 - height / 2;
                const arena =
                  f.publicDraw || recycle
                    ? document.querySelector(".riftbound-arena")?.getBoundingClientRect()
                    : undefined;
                const fanOffset = recycle
                  ? recycle.offset *
                    Math.min(width * 0.75, (arena?.width ?? window.innerWidth) * 0.16)
                  : 0;
                const revealX =
                  (arena?.left ?? 0) +
                  ((arena?.width ?? window.innerWidth) - width) / 2 +
                  fanOffset;
                const revealY =
                  (arena?.top ?? 0) + ((arena?.height ?? window.innerHeight) - height) / 2;
                const flightDuration =
                  f.publicDraw || recycle
                    ? revealDuration
                    : f.discardReveal
                      ? Math.max(1.2, duration * 3.4)
                      : (f.duration ?? duration);
                const revealTimes = [
                  0,
                  f.publicDraw || recycle ? 0.3 : 0.24,
                  recycle ? (recycle.hasDraw ? 0.66 : 0.57) : f.publicDraw ? 0.76 : 0.66,
                  1,
                ];
                const revealFlip = f.publicDraw && !f.stationaryReveal;
                const coversFaceOnArrival = !f.stationaryReveal && f.concealOnArrival;
                const actor = spectating
                  ? f.entity.ownerId === "p1"
                    ? "Player 1"
                    : "Player 2"
                  : f.entity.ownerId === viewerId
                    ? "You"
                    : "Opponent";
                const label = f.publicDraw ? `${actor} revealed ${f.entity.title}` : undefined;
                return (
                  <motion.div
                    key={f.key}
                    data-placement-flight={f.placement || undefined}
                    data-card-flight={f.id}
                    aria-hidden={!label || undefined}
                    data-public-draw={
                      f.publicDraw ? (f.stationaryReveal ? "stationary" : "flight") : undefined
                    }
                    data-discard-reveal={f.discardReveal || undefined}
                    data-inspection-recycle={recycle ? true : undefined}
                    data-flight-source-x={f.from.x + f.from.width / 2}
                    data-flight-source-y={f.from.y + f.from.height / 2}
                    data-flight-delay={f.delay ?? 0}
                    data-flight-target-y={f.to.y}
                    data-pile-shuffle={f.shuffle || undefined}
                    className="riftbound-card-flight"
                    style={{
                      width,
                      height,
                      zIndex: f.publicDraw ? 1 : undefined,
                      transformOrigin: "center center",
                    }}
                    initial={
                      f.stationaryReveal
                        ? {
                            x: revealX,
                            y: revealY,
                            scale: revealHeight / height,
                            opacity: 0,
                          }
                        : {
                            x: sourceX,
                            y: sourceY,
                            rotate: f.fromTurn,
                            scale: (sourceHeight / height) * (f.spawn ? 0.65 : 1),
                            opacity: f.spawn || ((f.publicDraw || recycle) && f.delay) ? 0 : 1,
                          }
                    }
                    animate={
                      f.stationaryReveal
                        ? { opacity: [0, 1, 1, 0] }
                        : {
                            x: centerReveal
                              ? [sourceX, revealX, revealX, targetX]
                              : f.shuffle
                                ? [targetX, targetX + width * 0.35, targetX - width * 0.2, targetX]
                                : targetX,
                            y: centerReveal
                              ? [sourceY, revealY, revealY, targetY]
                              : f.shuffle
                                ? [targetY, targetY - 12, targetY + 5, targetY]
                                : targetY,
                            rotate: f.shuffle ? [0, 8, -5, 0] : f.toTurn,
                            scale: centerReveal
                              ? [
                                  sourceHeight / height,
                                  ((recycle ? 0.78 : 1) * revealHeight) / height,
                                  ((recycle ? 0.78 : 1) * revealHeight) / height,
                                  targetHeight / height,
                                ]
                              : f.vanish
                                ? 0.65
                                : targetHeight / height,
                            opacity: recycle
                              ? [1, 1, 1, 0]
                              : f.publicDraw
                                ? [1, 1, 1, 1]
                                : f.vanish
                                  ? 0
                                  : 1,
                          }
                    }
                    transition={{
                      duration: f.placement ? flightDuration * 0.78 : flightDuration,
                      times: f.stationaryReveal
                        ? [0, 0.05, 0.95, 1]
                        : centerReveal
                          ? revealTimes
                          : undefined,
                      delay: f.shuffle ? stagger(index) / 2 : (f.delay ?? 0),
                      ease: [0.22, 0.7, 0.25, 1],
                      opacity: recycle
                        ? { duration: flightDuration, delay: f.delay, times: [0, 0.3, 0.91, 1] }
                        : undefined,
                    }}
                    onUpdate={
                      f.onDrawStart
                        ? (pose) => {
                            if (
                              !startedDraws.current.has(f) &&
                              !f.signal?.aborted &&
                              (pose.x !== sourceX || pose.y !== sourceY)
                            ) {
                              startedDraws.current.add(f);
                              f.onDrawStart?.(f.id);
                            }
                          }
                        : undefined
                    }
                    onAnimationStart={() => {
                      reportManualMotion(f.key, flightKind(f), "started");
                    }}
                    onAnimationComplete={() => completePart(f, "pose")}
                  >
                    <motion.div
                      className="riftbound-card-flight-turn"
                      aria-hidden="true"
                      initial={{ rotateY: f.flip === "open" ? 180 : 0 }}
                      animate={{
                        rotateY: revealFlip
                          ? [180, 180, 0, 0, coversFaceOnArrival ? 180 : 0]
                          : f.flip === "close"
                            ? 180
                            : 0,
                        ...(f.placement ? { scale: [1, 1, 0.97, 1] } : {}),
                      }}
                      transition={{
                        duration: revealFlip
                          ? flightDuration
                          : centerReveal
                            ? flightDuration * 0.24
                            : (f.duration ?? duration) * 0.9,
                        times: revealFlip ? [0, 0.3, 0.45, 0.76, 1] : undefined,
                        delay: f.delay ?? 0,
                        scale: { duration: flightDuration, times: [0, 0.78, 0.86, 1] },
                      }}
                      onAnimationComplete={() => {
                        if (f.flip) completePart(f, "flip");
                        if (f.placement) completePart(f, "settle");
                      }}
                    >
                      <div className="riftbound-card-flight-front">
                        <RiftboundCardFace
                          as="div"
                          entity={f.entity}
                          fill
                          fullImageChrome="edge-to-edge"
                        />
                      </div>
                      <img
                        className="riftbound-card-flight-back"
                        src={f.entity.backImageUrl ?? RIFTBOUND_MAIN_DECK_BACK}
                        alt=""
                      />
                    </motion.div>
                    {label && (
                      <motion.div
                        className="riftbound-card-flight-reveal-label"
                        role="status"
                        initial={{ opacity: f.stationaryReveal ? 1 : 0 }}
                        animate={{ opacity: f.stationaryReveal ? 1 : [0, 0, 1, 1, 0, 0] }}
                        transition={{
                          duration: flightDuration,
                          delay: f.delay,
                          times: f.stationaryReveal ? undefined : [0, 0.37, 0.46, 0.71, 0.8, 1],
                        }}
                      >
                        {label}
                      </motion.div>
                    )}
                  </motion.div>
                );
              })}
            </div>,
            portalTarget,
          ),
  };
}
