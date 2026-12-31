import { RuneTransferContacts, type TransferContacts } from "./transfer-contacts";
import { useRiftboundPresentation } from "./card-localization";
import { RIFTBOUND_RUNE_DECK_BACK } from "./card-backs";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";

import { CARD_PRESENTATION_LAYERS } from "@tcg/simulator-ui";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { manualBranch, type RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";

import { runeFeedback } from "./rune-feedback";
import { reportManualMotion } from "./manual-motion-diagnostics";

type Rect = { x: number; y: number; width: number; height: number };
type Flight = {
  key: string;
  id: string;
  from: Rect;
  to: Rect;
  rotation: number;
  channel: boolean;
  lift: { x: number; y: number };
  contacts?: TransferContacts;
  entity: SimulatorEntity;
};
const rect = (node: HTMLElement): Rect => {
  const bounds = node.getBoundingClientRect();
  return { x: bounds.left, y: bounds.top, width: bounds.width, height: bounds.height };
};

// A quarter-turn shortens the visible height. Lower it by half the difference
// so ready and exhausted runes share the same bottom edge (744 × 1039 art).
export const runeBaselineOffset = (rotation: number) =>
  rotation % 180 === 0 ? "0%" : `${((1039 - 744) / (2 * 1039)) * 100}%`;

/** Transfers travel between measured screen-space card/deck anchors, outside the scrolling bank.
 * Only previously public information is retained for a recycle flight.
 */
export function useRuneFlights(
  state: RiftboundClientMatchStateV1,
  player: string,
  duration: number,
  readOnly: boolean,
  deckRef: RefObject<HTMLButtonElement | null>,
  nodes: RefObject<Map<string, HTMLDivElement>>,
) {
  const contacts = useContext(RuneTransferContacts)?.[player];
  const { entityFor } = useRiftboundPresentation();
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => setPortalTarget(document.body), []);
  const previous = useRef<
    | {
        state: RiftboundClientMatchStateV1;
        cards: Map<string, Rect>;
        deck?: Rect;
        contacts?: TransferContacts;
      }
    | undefined
  >(undefined);
  const [flights, setFlights] = useState<Flight[]>([]);
  const flightBatch = useRef(0);
  useLayoutEffect(() => {
    const signal = contacts?.signal;
    if (!signal) return;
    const cancel = () => {
      for (const flight of flights) reportManualMotion(flight.id, "rune-transfer", "released");
      setFlights([]);
    };
    signal.addEventListener("abort", cancel, { once: true });
    return () => signal.removeEventListener("abort", cancel);
  }, [contacts?.signal, flights]);
  useLayoutEffect(() => {
    const before = previous.current;
    const cards = new Map([...nodes.current].map(([id, node]) => [id, rect(node)]));
    const deck = deckRef.current ? rect(deckRef.current) : undefined;
    previous.current = { state, cards, deck, contacts };
    if (before && manualBranch(before.state) !== manualBranch(state)) {
      for (const f of flights) reportManualMotion(f.id, "rune-transfer", "released");
      if (flights.length) setFlights([]);
      return;
    }
    // Intermediate automated poses can share the previous activity marker. A fresh
    // transfer request still needs a readiness reply, even when no rune can move.
    const requested = !!contacts && contacts !== before?.contacts && !contacts.signal?.aborted;
    const changed = requested || (!!before && runeFeedback(before.state, state, player).changed);
    if (readOnly || duration === 0) {
      if (!readOnly && changed) contacts?.onReady([]);
      for (const flight of flights) {
        if (!readOnly) flight.contacts?.onLand(flight.id);
        reportManualMotion(flight.id, "rune-transfer", "released");
      }
      if (flights.length) setFlights([]);
      return;
    }
    if (!changed) return;
    if (!before || !deck || !before.deck || document.hidden) {
      contacts?.onReady([]);
      return;
    }
    const batch = ++flightBatch.current;
    const next: Flight[] = [];
    const oldRunes = before.state.zoneOrder[`${player}:runes`] ?? [],
      newRunes = state.zoneOrder[`${player}:runes`] ?? [];
    const oldDeckSize = before.state.zoneOrder[`${player}:runeDeck`]?.length ?? 0,
      newDeckSize = state.zoneOrder[`${player}:runeDeck`]?.length ?? 0;
    const candidates = new Set([...oldRunes, ...newRunes]);
    for (const id of candidates) {
      const current = state.cards[id],
        prior = before.state.cards[id];
      const channel =
        !!current &&
        current.zone === "runes" &&
        current.face === "up" &&
        !oldRunes.includes(id) &&
        newDeckSize < oldDeckSize;
      const recycle =
        !!prior &&
        prior.zone === "runes" &&
        prior.face === "up" &&
        !newRunes.includes(id) &&
        newDeckSize > oldDeckSize;
      const card = channel ? current : prior;
      if ((!channel && !recycle) || !card) continue;
      const from = channel ? before.deck : before.cards.get(id);
      const to = channel ? cards.get(id) : deck;
      if (!from || !to) continue;
      const node = nodes.current.get(card.id) ?? [...nodes.current.values()][0];
      const bank = node?.closest<HTMLElement>(".riftbound-rune-bank");
      if (channel && bank) {
        const bounds = bank.getBoundingClientRect();
        to.x = Math.max(bounds.left, Math.min(to.x, bounds.right - to.width));
      }
      next.push({
        key: `${state.activity.at(-1)?.id ?? "transfer"}:${batch}:${card.id}`,
        id: card.id,
        from,
        to,
        channel,
        lift: {
          x: bank
            ? bank.getBoundingClientRect().left +
              bank.getBoundingClientRect().width / 2 -
              from.width / 2
            : from.x,
          y: Math.max(12, (bank?.getBoundingClientRect().top ?? from.y) - from.height * 1.3),
        },
        contacts,
        rotation: card.rotation,
        entity: entityFor(card, channel ? state : before.state, true),
      });
    }
    const order = state.zoneOrder[`${player}:runes`] ?? [];
    next.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    contacts?.onReady(next.map((flight) => flight.id));
    if (next.length)
      setFlights((current) => [
        ...current.filter((flight) => !next.some((entry) => entry.id === flight.id)),
        ...next,
      ]);
  });
  return {
    flying: new Set(flights.map((flight) => flight.id)),
    layer:
      portalTarget === null
        ? null
        : createPortal(
            <div
              className="riftbound-rune-flights"
              style={{ zIndex: CARD_PRESENTATION_LAYERS.held }}
              aria-hidden="true"
            >
              {flights.map((flight, index) => (
                <div
                  key={flight.key}
                  className="riftbound-rune-transfer"
                  style={
                    flight.channel
                      ? undefined
                      : {
                          // Cut the deck footprint out of the overlay so a recycled rune
                          // disappears beneath the real pile, rather than landing on its top.
                          clipPath: `path(evenodd, "M 0 0 H ${window.innerWidth} V ${window.innerHeight} H 0 Z M ${flight.to.x} ${flight.to.y} h ${flight.to.width} v ${flight.to.height} h ${-flight.to.width} Z")`,
                        }
                  }
                >
                  <motion.div
                    className="riftbound-rune-flight"
                    style={{
                      left: 0,
                      top: 0,
                      width: flight.from.width,
                      height: flight.from.height,
                      transformOrigin: "center center",
                      willChange: "transform",
                    }}
                    initial={{
                      x: flight.from.x,
                      y:
                        flight.from.y +
                        (!flight.channel && flight.rotation % 180 !== 0
                          ? (flight.from.height * (1039 - 744)) / (2 * 1039)
                          : 0),
                      scaleX: 1,
                      scaleY: 1,
                      rotate: flight.channel ? 0 : flight.rotation,
                    }}
                    animate={{
                      x: flight.channel
                        ? flight.to.x + (flight.to.width - flight.from.width) / 2
                        : [
                            flight.from.x,
                            flight.lift.x,
                            flight.lift.x,
                            flight.to.x + (flight.to.width - flight.from.width) / 2,
                          ],
                      y: !flight.channel
                        ? [
                            flight.from.y,
                            flight.lift.y,
                            flight.lift.y,
                            flight.to.y + (flight.to.height - flight.from.height) / 2,
                          ]
                        : flight.to.y +
                          (flight.to.height - flight.from.height) / 2 +
                          (flight.channel && flight.rotation % 180 !== 0
                            ? (flight.to.height * (1039 - 744)) / (2 * 1039)
                            : 0),
                      scaleX: flight.channel
                        ? flight.to.width / flight.from.width
                        : [1, 1.35, 1.35, flight.to.width / flight.from.width],
                      scaleY: flight.channel
                        ? flight.to.height / flight.from.height
                        : [1, 1.35, 1.35, flight.to.height / flight.from.height],
                      rotate: flight.channel ? flight.rotation : 0,
                    }}
                    transition={{
                      duration: flight.channel ? duration : Math.max(1.1, duration * 3),
                      times: flight.channel ? undefined : [0, 0.25, 0.65, 1],
                      delay: index * duration * 0.18,
                      ease: [0.22, 0.7, 0.25, 1],
                    }}
                    onAnimationComplete={() => {
                      if (flight.contacts?.signal?.aborted) return;
                      flight.contacts?.onLand(flight.id);
                      reportManualMotion(flight.id, "rune-transfer", "settled");
                      setFlights((current) => current.filter((entry) => entry.key !== flight.key));
                    }}
                    onAnimationStart={() =>
                      reportManualMotion(flight.id, "rune-transfer", "started")
                    }
                  >
                    <motion.div
                      className="riftbound-rune-flip"
                      initial={{ rotateY: flight.channel ? 180 : 0 }}
                      animate={{ rotateY: flight.channel ? 0 : [0, 0, 180, 180] }}
                      transition={{
                        duration: flight.channel ? duration * 0.8 : Math.max(1.1, duration * 3),
                        times: flight.channel ? undefined : [0, 0.35, 0.6, 1],
                        delay: index * duration * 0.18,
                      }}
                    >
                      <div className="riftbound-rune-flight-front">
                        <CardFace
                          entity={flight.entity}
                          as="div"
                          fill
                          fullImageChrome="edge-to-edge"
                        />
                      </div>
                      <img
                        className="riftbound-rune-flight-back"
                        src={RIFTBOUND_RUNE_DECK_BACK}
                        alt=""
                      />
                    </motion.div>
                  </motion.div>
                </div>
              ))}
            </div>,
            portalTarget,
          ),
  };
}
