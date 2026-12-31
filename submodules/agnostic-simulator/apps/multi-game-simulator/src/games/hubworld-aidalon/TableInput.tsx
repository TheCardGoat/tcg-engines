import {
  defaultDropAnimationSideEffects,
  pointerWithin,
  rectIntersection,
  useDndContext,
} from "@dnd-kit/core";
import { CardFace, PointerDragDropSurface } from "@tcg/simulator-ui";
import type { CardView, GameView, Move, Seat } from "@tcg/hubworld-aidalon-engine";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type HTMLAttributes,
  type Ref,
} from "react";
import { motion } from "motion/react";
import { cardEntity } from "./Cards";
import { cardFaceUrl } from "./card-art";

import { cardPlacements, placementPreview, slotTarget } from "./card-actions";

export function PlacementHint({
  view,
  moves,
  children,
}: {
  view: GameView;
  moves: Move[];
  children: ReactNode;
}) {
  const { active, over } = useDndContext();
  if (!active) return children;
  const choices = cardPlacements(moves, active.id);
  const target = choices.find((move) => slotTarget(view.actor, move.slot) === over?.id);
  if (target)
    return placementPreview(target.kind, target.slot, view.players[view.actor].grid[target.slot]);
  return "Drop on a marked slot. Release elsewhere to cancel.";
}

const OverlayCardContext = createContext<string | null>(null);
export function useOverlayCardId() {
  return useContext(OverlayCardContext);
}

interface CardGrip {
  lift?: number;
  origin: string;
  handFace?: CSSProperties;
  reducedMotion: boolean;
}

const returnAnimation = {
  duration: 230,
  easing: "cubic-bezier(0.22, 0.72, 0.25, 1)",
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { visibility: "hidden" } },
    className: { dragOverlay: "hwa-returning" },
  }),
};

function HeldArtwork({ card, board }: { card: CardView; board: boolean }) {
  if (!board)
    return <CardFace as="div" density="compact" embedded fill entity={cardEntity(card)} />;
  const face = cardFaceUrl(card.definition);
  return face ? <img src={face} alt="" draggable={false} /> : card.definition?.name;
}

interface Landing {
  id: string;
  seat: Seat;
  slot: number;
  board: boolean;
  from: DOMRect;
  to: { left: number; top: number; width: number; height: number };
  width: number;
  height: number;
  angle: number;
}

function LandingCard({
  landing,
  card,
  atSlot,
  onContact,
  onDone,
}: {
  landing: Landing;
  card: CardView;
  atSlot: boolean;
  onContact: () => void;
  onDone: () => void;
}) {
  const { from, to, width, height, angle } = landing;
  // Crop the portrait to the landscape slot while keeping the printed art in proportion.
  const scale = to.width / width;
  const crop = Math.max(0, (height - to.height / scale) / 2);
  const dx = to.left + to.width / 2 - (from.x + from.width / 2);
  const dy = to.top + to.height / 2 - (from.y + from.height / 2);
  return (
    <motion.div
      className="hwa-landing-card"
      aria-hidden
      style={{
        left: from.x + (from.width - width) / 2,
        top: from.y + (from.height - height) / 2,
        width,
        height,
      }}
      initial={{
        transform: `translate3d(0px, 0px, 0px) scale(1) rotate(${angle}deg)`,
        opacity: 1,
        filter: "drop-shadow(0px 15px 10px #24162999)",
      }}
      animate={{
        transform: `translate3d(${dx}px, ${dy}px, 0px) scale(${scale}) rotate(0deg)`,
        opacity: atSlot ? 0 : 1,
        filter: "drop-shadow(0px 1px 1px #24162955)",
      }}
      transition={{
        duration: 0.19,
        ease: [0.22, 0.68, 0.3, 1],
        opacity: { duration: 0.075, ease: "linear" },
      }}
      onAnimationComplete={atSlot ? onDone : onContact}
    >
      <motion.div
        className="hwa-held-art"
        data-board={landing.board || undefined}
        initial={{ clipPath: "inset(0px 0px round 5px)" }}
        animate={{ clipPath: `inset(${crop}px 0px round 5px)` }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        <HeldArtwork card={card} board={landing.board} />
      </motion.div>
    </motion.div>
  );
}

function DragFace({
  card,
  grip,
  attachFace,
  show,
}: {
  card: CardView;
  grip: CardGrip;
  attachFace: Ref<HTMLDivElement>;
  show: (id: string | null) => void;
}) {
  // dnd-kit keeps this face mounted until a rejected drop finishes returning.
  const attach = useCallback(
    (node: HTMLDivElement | null) => show(node ? card.id : null),
    [show, card.id],
  );
  return (
    <div
      className="hwa-drag-grip"
      ref={attach}
      data-still={grip.reducedMotion || undefined}
      style={{
        transformOrigin: grip.origin,
        translate: grip.lift ? `0 -${grip.lift}px` : undefined,
      }}
    >
      <div
        ref={attachFace}
        className="hwa-drag-face hwa-held-art"
        data-board={!grip.handFace || undefined}
        style={grip.handFace}
      >
        <HeldArtwork card={card} board={!grip.handFace} />
      </div>
    </div>
  );
}

const touchSlop = 8;

// Observe the same gesture as the touch sensor. Only a stationary press
// opens a preview. Never prevent touchmove or touchend from reaching dnd-kit.
export function useTouchPreview(view: GameView, mobile: boolean) {
  const [preview, setPreview] = useState<{ src: string; y: number } | null>(null);
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const held = useRef(false);
  const touchCard = useRef(false);

  function dismiss() {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
    setPreview(null);
  }
  useEffect(() => {
    window.addEventListener("blur", dismiss);
    return () => {
      window.removeEventListener("blur", dismiss);
      dismiss();
    };
  }, [view, mobile]);

  const handlers: HTMLAttributes<HTMLDivElement> = {
    onPointerDownCapture() {
      held.current = false;
      touchCard.current = false;
    },
    onTouchStartCapture(event) {
      dismiss();
      if (event.touches.length !== 1 || !(event.target instanceof Element)) return;
      const card = event.target.closest(
        '.hwa-hand-hit, .hwa-slot[data-filled="true"], .hwa-pocket-seeker, .hwa-opening-seeker',
      );
      if (!card) return;
      // Consume holds on hidden cards too, without exposing a face or firing a tap.
      const image = card.querySelector<HTMLImageElement>("img");
      touchCard.current = true;
      const { clientX: x, clientY: y } = event.touches[0];
      const timer = window.setTimeout(() => {
        held.current = true;
        if (image?.isConnected && image.src) setPreview({ src: image.src, y });
      }, 400);
      press.current = { x, y, timer };
    },
    onTouchMoveCapture(event) {
      const start = press.current;
      if (!start) return;
      const finger = event.touches[0];
      if (!finger || Math.hypot(finger.clientX - start.x, finger.clientY - start.y) > touchSlop)
        dismiss();
    },
    onTouchEndCapture: dismiss,
    onTouchCancelCapture: dismiss,
    onContextMenuCapture(event) {
      if (!touchCard.current) return;
      event.preventDefault();
      event.stopPropagation();
    },
    onClickCapture(event) {
      if (!held.current || !event.detail) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
  return { preview, handlers: mobile ? handlers : undefined };
}

export function TableInput({
  mobile,
  view,
  moves,
  onMove,
  onReject,
  onPickup,
  viewer,
  reducedMotion,
  children,
}: {
  mobile?: boolean;
  view: GameView;
  moves: Move[];
  onMove: (id: string, dragged: boolean) => void;
  onReject?: () => void;
  onPickup: () => void;
  viewer: Seat | null;
  reducedMotion: boolean;
  children: ReactNode;
}) {
  const [overlayId, showOverlay] = useState<string | null>(null);
  const faceRef = useRef<HTMLDivElement>(null);
  const [landing, setLanding] = useState<Landing | null>(null);
  const [contact, setContact] = useState<Landing | null>(null);
  const landedCard =
    landing && viewer === landing.seat && view.players[landing.seat].grid[landing.slot];
  const showingLanding = !!landedCard && landedCard.id === landing?.id && !reducedMotion;
  useEffect(() => {
    if (landing && !showingLanding) setLanding(null);
  }, [landing, showingLanding]);
  const grip = useRef<CardGrip>({
    origin: "center",
    reducedMotion,
  });
  const activePlayer = view.players[view.actor];
  const cards = [...activePlayer.council, ...activePlayer.grid].filter(
    (card): card is CardView => !!card,
  );

  return (
    <PointerDragDropSurface<CardView>
      id="hubworld-table"
      cancelKey={`${view.actor}:${view.phase}:${view.round}:${moves.length}`}
      touchActivationConstraint={mobile ? { distance: touchSlop } : { delay: 160, tolerance: 8 }}
      decodeSource={(id) =>
        cards.find((card) => card.id === id && cardPlacements(moves, id).length > 0) ?? null
      }
      collisionDetection={(args) => {
        const targets = new Set(
          cardPlacements(moves, args.active.id).map((move) => slotTarget(view.actor, move.slot)),
        );
        const detect = args.pointerCoordinates ? pointerWithin : rectIntersection;
        return detect({
          ...args,
          droppableContainers: args.droppableContainers.filter((zone) =>
            targets.has(String(zone.id)),
          ),
        });
      }}
      overlayClassName="hwa-drag-overlay"
      dropAnimation={reducedMotion ? null : returnAnimation}
      onDragStart={(_, event) => {
        setLanding(null);
        onPickup();
        const input = event.activatorEvent;
        const point =
          input instanceof MouseEvent
            ? input
            : typeof TouchEvent !== "undefined" && input instanceof TouchEvent
              ? input.touches[0]
              : null;
        const button = input.target instanceof Element ? input.target.closest("button") : null;
        const rect = button?.getBoundingClientRect();
        const origin =
          point && rect && rect.width && rect.height
            ? `${(100 * (point.clientX - rect.x)) / rect.width}% ${(100 * (point.clientY - rect.y)) / rect.height}%`
            : "center";
        let handFace: CSSProperties | undefined;
        if (button?.classList.contains("hwa-hand-hit")) {
          // The overlay is axis-aligned. Restore the fan card's actual size and angle inside it.
          const item = button.closest(".card-fan-item");
          const transform = item && getComputedStyle(item).transform;
          const pose =
            transform && transform !== "none" ? new DOMMatrixReadOnly(transform) : { a: 1, b: 0 };
          const scale = Math.hypot(pose.a, pose.b);
          // If the fan has no layout yet, let the face fill the drag overlay.
          const style = getComputedStyle(button);
          const width = Number.parseFloat(style.width) * scale;
          const height = Number.parseFloat(style.height) * scale;
          handFace = {
            ...(width > 0 && height > 0 && { width, height }),
            rotate: `${Math.atan2(pose.b, pose.a)}rad`,
          };
        }
        // Lift only the artwork. The touch point still determines the drop slot.
        const lift =
          mobile && input.type === "touchstart" && point && rect
            ? rect.bottom - point.clientY + Math.max(44, rect.height / 2 + 8)
            : undefined;
        grip.current = { origin, handFace, reducedMotion, lift };
      }}
      renderOverlay={(card) => (
        <DragFace card={card} grip={grip.current} attachFace={faceRef} show={showOverlay} />
      )}
      onDragEnd={(card, target, event) => {
        const move =
          card &&
          cardPlacements(moves, card.id).find((m) => slotTarget(view.actor, m.slot) === target);
        if (!card || !move) {
          onReject?.();
          return { kind: "rejected" };
        }
        const face = faceRef.current;
        if (face && event.over && !reducedMotion) {
          const tilt = getComputedStyle(face.parentElement!).transform;
          const matrix = new DOMMatrixReadOnly(tilt === "none" ? undefined : tilt);
          const angle =
            Math.atan2(matrix.b, matrix.a) + parseFloat(String(grip.current.handFace?.rotate ?? 0));
          setLanding({
            id: card.id,
            seat: view.actor,
            slot: move.slot,
            board: !grip.current.handFace,
            from: face.getBoundingClientRect(),
            to: {
              left: event.over.rect.left,
              top: event.over.rect.top,
              width: event.over.rect.width,
              height: event.over.rect.height,
            },
            width: face.offsetWidth,
            height: face.offsetHeight,
            angle: (angle * 180) / Math.PI,
          });
        }
        onMove(move.id, !!face && !!event.over && !reducedMotion);
        return { kind: "accepted" };
      }}
    >
      {landing && showingLanding && landedCard && (
        <LandingCard
          key={landing.id}
          landing={landing}
          card={landedCard}
          atSlot={contact === landing}
          onContact={() => setContact(landing)}
          onDone={() => setLanding((current) => (current === landing ? null : current))}
        />
      )}
      <OverlayCardContext.Provider
        value={showingLanding && landing !== contact ? (landing?.id ?? null) : overlayId}
      >
        {children}
      </OverlayCardContext.Provider>
    </PointerDragDropSurface>
  );
}
