import { RIFTBOUND_MAIN_DECK_BACK } from "./card-backs";
import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { m } from "../../i18n/messages";
import { RiftboundCardPopover } from "./RiftboundCardPopover";
import type { RiftboundOpeningSelection } from "./RiftboundMatchOpening";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { actionStateDescription } from "./card-availability";
import { useRiftboundPresentation } from "./card-localization";
import { cardPresentation, RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { RiftboundAnnotations } from "./RiftboundAnnotations";
import type { CardGesture } from "./manual-interactions";
import { RiftboundMightBadge } from "./RiftboundMightBadge";
import { RiftboundCardTarget } from "./RiftboundCardTarget";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { useReducedMotion } from "@mantine/hooks";
import { useSimulatorSettings } from "../../simulator/settings/SimulatorSettingsProvider";
import { RefreshCw, GalleryHorizontalEnd } from "lucide-react";
import { Button } from "@mantine/core";
import { useResizeObserver, useViewportSize } from "@mantine/hooks";
import { edgeHandLayout, tabletopFanSlot, cardRowSlot } from "@tcg/simulator-presentation";
import { PointerDroppable, type DragMotion } from "@tcg/simulator-ui";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { orderedZoneCards } from "./arena-layout";

const PAGE_SIZE = 7;
const FAN_GUTTER = 30;
const FAN_PITCH = 0.72;
const HAND_STAGE_INSET = 12;
// Reveal most rules text on intent while keeping the resting hand tucked down.
const HOVER_LIFT = 88;

/** Screen-space fan: neither hand inherits the table camera or its transforms. */
export function RiftboundHand({
  state,
  player,
  local,
  phone = false,
  openEdge = false,
  disabled,
  selected,
  onSelect,
  onGesture,
  onInspect,
  onReturn,
  openingSelection,
  boardInteraction,
  dragMotion,
}: {
  openingSelection?: RiftboundOpeningSelection;
  boardInteraction?: RiftboundBoardInteraction;
  dragMotion?: DragMotion<string>;
  state: RiftboundClientMatchStateV1;
  player: string;
  local: boolean;
  phone?: boolean;
  openEdge?: boolean;
  disabled: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onGesture?: CardGesture;
  onInspect: (id: string) => void;
  onReturn: () => void;
}) {
  const { entityFor, cardName } = useRiftboundPresentation();
  const [ref, bounds] = useResizeObserver();
  const viewport = useViewportSize();
  const [page, setPage] = useState(0);
  const [focused, setFocused] = useState<string | null>(null);
  const drag = useSyncExternalStore(
    dragMotion?.subscribe ?? noSubscription,
    dragMotion?.getSnapshot ?? noDrag,
    noDrag,
  );
  const cards = orderedZoneCards(state, player, "hand");
  // Reserve the entire final card and both pager buttons before compressing the fan.
  const artHand = openEdge && local && !openingSelection;
  const phoneWidth = artHand
    ? Math.max(78, viewport.height * 0.265)
    : Math.max(72, viewport.height * 0.2);
  const capacity = (gutter: number) =>
    Math.max(1, 1 + Math.floor((bounds.width - gutter - phoneWidth) / 32));
  const backsOnly =
    phone && !local && cards.every((card) => card.cardId === "hidden" || !card.revealedTo?.length);
  const [peekBacks, setPeekBacks] = useState(false);
  const blindChoice =
    backsOnly && cards.some((card) => boardInteraction?.candidateIds.has(card.id));
  // Practice and hosted games normally supply count-only placeholders. Never
  // infer a legal pick from a position in the private hand.
  const showBacks = blindChoice || (peekBacks && cards.length > 0);
  const handLabel = m.value1_hand_length_value3({
    value1: local ? m.your() : m.opponent(),
    length: cards.length,
    value3: cards.length === 1 ? m.card_singular() : m.card_plural(),
  });
  const pageSize = backsOnly
    ? Math.max(1, cards.length)
    : phone && local && !openingSelection
      ? cards.length <= capacity(8)
        ? Math.max(1, cards.length)
        : capacity(88)
      : phone
        ? Math.max(PAGE_SIZE, Math.floor((bounds.width - 64) / 36))
        : PAGE_SIZE;
  // Commit the arriving page with its cards so the flight can measure its final slot.
  const [previousCount, setPreviousCount] = useState(cards.length);
  if (cards.length !== previousCount) {
    setPreviousCount(cards.length);
    if (local && cards.length > previousCount) setPage(Math.floor((cards.length - 1) / pageSize));
  }
  const pages = Math.max(1, Math.ceil(cards.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = cards.slice(current * pageSize, (current + 1) * pageSize);
  const review = local && !!openingSelection;
  const targeting = !!boardInteraction?.candidateIds.size;
  const reduced = useReducedMotion();
  const { settings } = useSimulatorSettings();
  const layoutDuration = reduced ? 0 : cardMotionMs("reposition", settings.animationSpeed) / 1000;
  const previousReview = useRef(review);
  const suppressHoverUntil = useRef(0);
  useLayoutEffect(() => {
    if (previousReview.current && !review) {
      setFocused(null);
      // The stationary pointer must not lift a card as the hand docks beneath it.
      suppressHoverUntil.current = performance.now() + 1000;
    }
    previousReview.current = review;
  }, [review]);
  const sidePager = phone && pages > 1;
  const fanSpan = Math.max(0, bounds.width - (sidePager ? 88 : phone && local ? 8 : FAN_GUTTER));
  // Fit the first three cards at normal spacing before compressing larger hands.
  const localCardWidth = fanSpan / (1 + FAN_PITCH * Math.min(2, Math.max(0, visible.length - 1)));
  const width = review
    ? Math.min(216, Math.max(72, bounds.width / (cards.length + 0.4)), viewport.height * 0.3)
    : phone && local
      ? phoneWidth
      : local
        ? Math.min(144, Math.max(88, localCardWidth), Math.max(88, viewport.height * 0.2))
        : Math.min(76, Math.max(38, viewport.height * 0.12));
  const cardHeight = cards.length ? width * 1.4 : 0;
  const edge = edgeHandLayout(cardHeight, !local);
  // Dock below the printed title. Keep the full card and its stable drag target;
  // only its position changes, so hover/focus can reveal it without a second preview.
  const clipped =
    local && !review
      ? cardHeight -
        (phone
          ? Math.min(
              viewport.height * (openEdge ? 0.24 : 0.16),
              cardHeight * (openEdge ? 0.68 : 0.53),
            )
          : cardHeight * 0.46) +
        HAND_STAGE_INSET
      : edge.clipped;
  const stageInset = HAND_STAGE_INSET;
  if (openEdge && backsOnly)
    return (
      <div
        className="riftbound-blind-fan"
        onKeyDown={(event) => {
          if (event.key === "Escape") setPeekBacks(false);
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setPeekBacks(false);
        }}
      >
        <button
          type="button"
          className="riftbound-rival-count"
          data-riftbound-hand={player}
          aria-label={handLabel}
          aria-expanded={showBacks}
          disabled={blindChoice || !cards.length}
          onClick={() => setPeekBacks(!peekBacks)}
        >
          <GalleryHorizontalEnd size={16} aria-hidden />
          {cards.length}
        </button>
        {/* Never mount card faces, names, drag payloads or private ids for blind picks. */}
        {showBacks && (
          <div>
            {cards.map((card, index) => (
              <button
                key={index}
                style={{ backgroundImage: "url(" + RIFTBOUND_MAIN_DECK_BACK + ")" }}
                type="button"
                aria-label={m.hidden_card() + " " + (index + 1)}
                disabled={!boardInteraction?.candidateIds.has(card.id)}
                aria-pressed={boardInteraction?.selectedIds.has(card.id) ?? false}
                onClick={() => boardInteraction?.onCard(card.id)}
              />
            ))}
          </div>
        )}
      </div>
    );
  return (
    <PointerDroppable
      id={`zone:${player}:hand`}
      data-riftbound-hand={player}
      disabled={disabled || !local}
      aria-label={handLabel}
      className={`riftbound-flat-hand ${local ? "is-local" : "is-rival"}`}
      style={
        local
          ? { bottom: review ? (phone ? "25%" : viewport.width < 600 ? "32%" : "21%") : -clipped }
          : {
              top: -edge.clipped,
              maxHeight: phone ? `calc(var(--opponent-band) + ${edge.clipped}px)` : undefined,
            }
      }
    >
      {({ isOver }) => (
        // The first measured frame determines how many cards fit. Do not expose
        // a temporary one-card fan to touch while the observer is pending.
        <div
          ref={ref}
          className={isOver ? "is-over" : ""}
          style={{ visibility: phone && !bounds.width ? "hidden" : undefined }}
        >
          {backsOnly && !!cards.length && (
            <span
              className="riftbound-phone-hand-count"
              aria-hidden="true"
              style={{ top: edge.clipped }}
            >
              {cards.length}
            </span>
          )}
          {(pages > 1 || (local && selected)) && (
            <div
              className="riftbound-flat-hand-label"
              data-side-pager={sidePager || undefined}
              style={local ? { bottom: clipped + 3 } : { top: edge.clipped + (sidePager ? 0 : 22) }}
            >
              {pages > 1 && (
                <Button
                  variant="subtle"
                  size="compact-xs"
                  aria-label={m.previous_value1_hand_page({
                    value1: local ? m.your_seat() : "opponent",
                  })}
                  disabled={current === 0}
                  onClick={() => setPage(current - 1)}
                >
                  ‹
                </Button>
              )}
              {pages > 1 && (
                <span>
                  {current + 1}/{pages}
                </span>
              )}
              {pages > 1 && (
                <Button
                  variant="subtle"
                  size="compact-xs"
                  aria-label={m.next_value1_hand_page({
                    value1: local ? m.your_seat() : "opponent",
                  })}
                  disabled={current === pages - 1}
                  onClick={() => setPage(current + 1)}
                >
                  ›
                </Button>
              )}
              {local && selected && (
                <Button variant="subtle" size="compact-xs" disabled={disabled} onClick={onReturn}>
                  {m.return_to_hand()}
                </Button>
              )}
            </div>
          )}
          <div
            className="riftbound-flat-hand-cards"
            style={{ height: !cards.length ? 32 : width * 1.4 + stageInset }}
          >
            {visible.map((card, index) => {
              const fan = tabletopFanSlot(
                index,
                visible.length,
                width,
                Math.max(width, fanSpan),
                review ? 0 : artHand ? 7 : phone ? 3 : local ? 14 : 5,
                review ? 0 : visible.length > 1 ? (artHand ? 6 : phone ? 2 : local ? 7 : 9) : 0,
                artHand ? 0.81 : FAN_PITCH,
              );
              const openingSlot = review
                ? cardRowSlot(
                    index,
                    visible.length,
                    Math.min(width + 12, (bounds.width - width) / Math.max(1, visible.length - 1)),
                  )
                : undefined;
              const choiceLabel = boardInteraction?.candidateIds.has(card.id)
                ? boardInteraction.handChoiceLabel
                : undefined;
              const held = drag?.source === card.id || boardInteraction?.stagedSource === card.id;
              // The payment tray already shows the source. Keep every other card reachable.
              const keepDocked = phone && boardInteraction?.paying && !drag;
              const active =
                !keepDocked && local && !targeting && (drag?.source ?? focused) === card.id;
              const showSelectedSource =
                !targeting &&
                !keepDocked &&
                !held &&
                local &&
                !review &&
                boardInteraction?.handSource === card.id;
              const authorized =
                card.cardId !== "hidden" && (local || (card.revealedTo?.length ?? 0) > 0);
              const entity = entityFor(card, state, authorized);
              const cost =
                artHand && authorized && entity.imageUrl ? cardPresentation(entity) : undefined;
              return (
                <RiftboundCardPopover
                  key={card.id}
                  entity={entity}
                  active={
                    !local && authorized && focused === card.id && !drag && !review && !targeting
                  }
                >
                  <motion.div
                    layout={local}
                    inert={boardInteraction?.stagedSource === card.id}
                    className="riftbound-flat-hand-card"
                    data-hand-active={active || showSelectedSource || undefined}
                    data-actionable={
                      boardInteraction?.actionState(card.id) === "available" || undefined
                    }
                    data-opening-selected={openingSelection?.selectedIds.has(card.id) || undefined}
                    data-action-state={review ? undefined : boardInteraction?.actionState(card.id)}
                    data-native-selected={boardInteraction?.selectedIds.has(card.id) || undefined}
                    data-native-candidate={boardInteraction?.candidateIds.has(card.id) || undefined}
                    transition={{ layout: { duration: layoutDuration, ease: "easeInOut" } }}
                    style={{
                      aspectRatio: 744 / 1039,
                      width,
                      // Center with layout. Motion temporarily replaces transforms
                      // while measuring a fan, which can move the hit area by half a card.
                      left: `calc(50% + ${(openingSlot?.x ?? fan.x) - width / 2}px)`,
                      top: local ? fan.drop : -fan.drop,
                      zIndex: active
                        ? 30
                        : `calc(${index + 1} + 10 * var(--riftbound-hand-raised))`,
                    }}
                  >
                    <RiftboundCardTarget
                      inspectable={authorized}
                      onInspectHold={
                        phone && authorized && !review ? () => onInspect(card.id) : undefined
                      }
                      id={`card:${card.id}`}
                      disabled={
                        boardInteraction
                          ? held || !boardInteraction.canDrag(card.id)
                          : disabled || !local
                      }
                      transformBehavior="overlay-only"
                      data-opening-selected={
                        openingSelection?.selectedIds.has(card.id) || undefined
                      }
                      data-actionable={
                        boardInteraction?.actionState(card.id) === "available" || undefined
                      }
                      data-action-state={
                        review ? undefined : boardInteraction?.actionState(card.id)
                      }
                      aria-description={
                        review
                          ? undefined
                          : actionStateDescription(boardInteraction?.actionState(card.id), true)
                      }
                      data-native-selected={boardInteraction?.selectedIds.has(card.id) || undefined}
                      style={
                        boardInteraction?.stagedSource === card.id
                          ? { pointerEvents: "none" }
                          : undefined
                      }
                      data-native-candidate={
                        boardInteraction?.candidateIds.has(card.id) || undefined
                      }
                      aria-pressed={review ? openingSelection?.selectedIds.has(card.id) : undefined}
                      aria-label={
                        authorized
                          ? `${review ? m.replace() : choiceLabel ? `${choiceLabel} ` : ""}${cardName(card.cardId, state)}`
                          : m.hidden_card()
                      }
                      onMouseEnter={() => {
                        if (performance.now() >= suppressHoverUntil.current) setFocused(card.id);
                      }}
                      onMouseLeave={() => setFocused(null)}
                      onFocus={() => setFocused(card.id)}
                      onBlur={() => setFocused(null)}
                      onClick={(event) =>
                        openingSelection
                          ? openingSelection.onToggle(card.id)
                          : onGesture
                            ? onGesture(card.id, event)
                            : local && !disabled
                              ? onSelect(card.id)
                              : card.face === "up" && onInspect(card.id)
                      }
                      onDoubleClick={() => authorized && onInspect(card.id)}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        if (onGesture) onGesture(card.id, event, true);
                        else onInspect(card.id);
                      }}
                      onKeyDownCapture={(event) => {
                        if (event.key === "Escape") {
                          onSelect(null);
                          setFocused(null);
                        }
                        if (event.key === "Enter" && local) {
                          event.preventDefault();
                          event.stopPropagation();
                          if (openingSelection && !event.shiftKey)
                            openingSelection.onToggle(card.id);
                          else if (boardInteraction && !event.shiftKey) {
                            if (!boardInteraction.onCard(card.id) && authorized) onInspect(card.id);
                          } else if ((event.shiftKey || disabled) && card.face === "up")
                            onInspect(card.id);
                          else if (!disabled) onSelect(card.id);
                        }
                      }}
                    >
                      {({ isDragging }) => (
                        <div>
                          {choiceLabel && !phone && (
                            <span className="riftbound-hand-choice-badge">{choiceLabel}</span>
                          )}
                          <div
                            className="riftbound-hand-face"
                            data-hand-choice={choiceLabel ? "true" : undefined}
                            style={{
                              opacity: isDragging || held ? 0 : 1,
                              transform: review
                                ? `translateY(${openingSelection?.selectedIds.has(card.id) ? -16 : active ? -8 : 0}px)`
                                : active || showSelectedSource
                                  ? `translateY(-${Math.min(HOVER_LIFT, cardHeight * 0.44)}px) rotate(${local ? fan.angle : -fan.angle}deg)`
                                  : `rotate(${local ? fan.angle : -fan.angle}deg)`,
                            }}
                          >
                            {cost && (
                              <span className="riftbound-hand-cost" aria-hidden="true">
                                {cost.energy !== undefined && <b>{cost.energy}</b>}
                                {!!cost.power && (
                                  <span>
                                    <img src={cost.powerIcon} alt="" draggable={false} />
                                    {cost.power}
                                  </span>
                                )}
                              </span>
                            )}
                            <CardFace
                              entity={entity}
                              fill
                              fullImageChrome="edge-to-edge"
                              as="div"
                              selected={
                                openingSelection
                                  ? openingSelection.selectedIds.has(card.id)
                                  : selected === card.id
                              }
                            />
                            <RiftboundAnnotations card={card} concealed={!authorized} />
                            <RiftboundMightBadge
                              state={state}
                              card={card}
                              definition={state.cardDefinitions[card.cardId]}
                              concealed={!authorized}
                            />
                            {openingSelection?.selectedIds.has(card.id) && (
                              <motion.span
                                className="riftbound-opening-swap-mark"
                                aria-hidden="true"
                                initial={{ opacity: 0, scale: 0.65, rotate: -45 }}
                                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                                transition={{ duration: layoutDuration, ease: "easeOut" }}
                              >
                                <RefreshCw size={19} strokeWidth={1.8} />
                              </motion.span>
                            )}
                          </div>
                        </div>
                      )}
                    </RiftboundCardTarget>
                  </motion.div>
                </RiftboundCardPopover>
              );
            })}
          </div>
        </div>
      )}
    </PointerDroppable>
  );
}

const noDrag = () => null;
const noSubscription = () => () => {};
