import { useReducedMotion } from "@mantine/hooks";
import type { GameState } from "@tcg/riftbound-engine";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { cardMotionMs, cardStaggerMs } from "@tcg/simulator-runtime/animation";
import { CARD_PRESENTATION_LAYERS } from "@tcg/simulator-ui";
import { motion } from "motion/react";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { RiftboundCardFace } from "./RiftboundCardFace";

export const PileArena = createContext<RefObject<HTMLElement | null> | null>(null);
export type PileOrigin = {
  player: string;
  zone: "deck" | "discard" | "banished" | "runeDeck";
  edge?: "top" | "bottom";
};

export function pileOrigin(state: GameState, id: string): PileOrigin | undefined {
  const card = state.cards[id];
  if (!card) return;
  const zone = card.zone === "trash" ? "discard" : card.zone;
  if (zone !== "discard" && zone !== "banished" && zone !== "deck" && zone !== "runeDeck") return;
  const prompt = state.prompt;
  const top =
    zone === "deck" &&
    (prompt?.type === "inspectDeck" ||
      prompt?.type === "inspectReplacement" ||
      (prompt?.type === "cards" && prompt.reason === "predict"));
  return { player: card.owner, zone, edge: top ? "top" : undefined };
}

// A preview never changes zones. Keep the real button in the grid and animate
// only its viewer-authorized face above the picker, outside its clipping area.
export function RiftboundPileReveal({
  origin,
  entity,
  children,
  index = 0,
}: {
  origin?: PileOrigin;
  entity: SimulatorEntity;
  children: ReactNode;
  index?: number;
}) {
  const arena = useContext(PileArena);
  const marker = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const {
    settings: { animationSpeed },
  } = useSimulatorSettings();
  const duration =
    reduced || animationSpeed === "off" ? 0 : cardMotionMs("transfer", animationSpeed);
  const pile = origin && origin.player + ":" + origin.zone;
  const edge = origin?.edge;
  const enabled = !!arena && !!pile && duration > 0 && entity.face !== "hidden" && index < 12;
  // Undefined waits for layout. Null renders immediately without a flight.
  const [flight, setFlight] = useState<{ from: DOMRect; to: DOMRect } | null>();
  useLayoutEffect(() => {
    if (!enabled) return;
    const frame = requestAnimationFrame(() => {
      const from = arena.current
        ?.querySelector(`[data-riftbound-pile="${CSS.escape(pile)}"]`)
        ?.getBoundingClientRect();
      const slot = marker.current?.parentElement?.getBoundingClientRect();
      const visible = (box?: DOMRect) =>
        box &&
        box.width &&
        box.height &&
        box.top < window.innerHeight &&
        box.bottom > 0 &&
        box.left < window.innerWidth &&
        box.right > 0;
      if (!from || !slot || !visible(from) || !visible(slot)) {
        setFlight(null);
        return;
      }
      // A grid button can fill a whole column. Fly to its centered artwork.
      const ratio = entity.imageAspectRatio ?? 744 / 1039;
      const width = Math.min(slot.width, slot.height * ratio);
      const height = width / ratio;
      const to = new DOMRect(
        slot.left + (slot.width - width) / 2,
        slot.top + (slot.height - height) / 2,
        width,
        height,
      );
      setFlight({ from, to });
    });
    const cancel = () => setFlight(null);
    window.addEventListener("resize", cancel);
    return () => {
      window.removeEventListener("resize", cancel);
      cancelAnimationFrame(frame);
    };
  }, [arena, enabled, pile, edge, entity.id, entity.imageAspectRatio]);
  if (!enabled) return children;
  const { from, to } = flight ?? {};
  const lift = edge === "top" ? -32 : edge === "bottom" ? 32 : 0;
  return (
    <>
      <span
        ref={marker}
        style={{ display: "contents", visibility: flight === null ? undefined : "hidden" }}
      >
        {children}
      </span>
      {from &&
        to &&
        createPortal(
          <motion.div
            aria-hidden
            inert
            data-riftbound-reveal={edge ?? origin.zone}
            style={{
              position: "fixed",
              pointerEvents: "none",
              top: 0,
              left: 0,
              width: to.width,
              height: to.height,
              zIndex: CARD_PRESENTATION_LAYERS.held,
            }}
            initial={{
              x: from.left + (from.width - to.width) / 2,
              y: from.top + (from.height - to.height) / 2,
              scale: Math.min(1, from.height / to.height, from.width / to.width),
            }}
            animate={{
              x: [
                null,
                from.left + (from.width - to.width) / 2 + (to.left - from.left) * 0.12,
                to.left,
              ],
              y: [null, from.top + (from.height - to.height) / 2 + lift, to.top],
              scale: 1,
            }}
            transition={{
              duration: duration / 1000,
              delay: cardStaggerMs(Math.min(index, 4), animationSpeed) / 1000,
              times: [0, 0.28, 1],
              ease: "easeOut",
            }}
            onAnimationComplete={() => setFlight(null)}
          >
            <RiftboundCardFace entity={entity} as="div" fill fullImageChrome="edge-to-edge" />
          </motion.div>,
          document.body,
        )}
    </>
  );
}
