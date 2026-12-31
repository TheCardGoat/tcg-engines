import { useState, type ReactNode } from "react";
import { useReducedMotion, useResizeObserver } from "@mantine/hooks";
import {
  STANDARD_CARD_IMAGE_ASPECT_RATIO,
  type SimulatorEntity,
  type SimulatorZone,
} from "@tcg/simulator-contract";
import { CARD_FACE_WIDTH } from "./CardFace";

import { cx } from "../class-names";
import { useActiveLayout, type ActiveLayout } from "../hooks/useActiveLayout";
import { AnimatedEntityCollection, AnimatedEntitySlot } from "../animation";
import { type ZoneCardInput, ZoneCardFace } from "./ZoneCardFace";
import { projectSimulatorEntityForFace } from "./entity-visibility";

const hoverLift = 16;
const hoverScale = 1.12;

type FanStyle = "arc" | "shallow" | "spread";

export interface CardFanProps extends ZoneCardInput {
  entities: SimulatorEntity[];
  /** Override the card control when the table supplies its own input bindings. */
  renderCard?: (entity: SimulatorEntity, index: number) => ReactNode;
  /** Width of the card face in CSS pixels. Used for spacing and hover geometry. */
  cardWidth?: number;
  /** Usable scrollport height for a portrait fan, including the raised face. */
  availableHeight?: number;
  /** Entity ids that are currently legal spatial choices. */
  highlightedIds?: ReadonlySet<string>;
  /** Spread keeps each card center exposed, including in large hands. */
  fanStyle?: FanStyle;
  /** Keep a passive fan at the table edge when the interactive hand switches to a touch row. */
  layoutOverride?: ActiveLayout;
  density?: "compact" | "normal";
  selectionOrder?: ReadonlyMap<string, number>;
  orientation?: "portrait" | "landscape";
  ariaLabel?: string;
  onPlay?: (entity: SimulatorEntity) => void;
  zone?: SimulatorZone;
}

export interface CardFanItemState {
  index: number;
  total: number;
  selected: boolean;
  density: "compact" | "normal";
  mobile: boolean;
  active: boolean;
}

export function CardFan({
  entities,
  renderCard,
  cardWidth,
  availableHeight,
  highlightedIds,
  fanStyle = "arc",
  layoutOverride,
  density = "compact",
  selectedId,
  selectionOrder,
  interactionStateFor,
  orientation = "portrait",
  ariaLabel = "Card fan",
  onSelect,
  onPlay,
  zone,
}: CardFanProps) {
  const isLandscape = orientation === "landscape";
  const viewportLayout = useActiveLayout();
  const activeLayout = layoutOverride ?? viewportLayout;
  const [fanRef, fanBounds] = useResizeObserver();
  const spread = fanStyle === "spread" && activeLayout === "desktop";
  const faceWidth = cardWidth ?? CARD_FACE_WIDTH[density];
  // The straightened card grows upwards. A rotated neighbor can also extend
  // below the fan and scroll the row down when a card receives focus.
  const edgeAngle = (Math.abs(computeFanAngle(0, entities.length, fanStyle)) * Math.PI) / 180;
  const raisedHeightPerPixel =
    hoverScale / STANDARD_CARD_IMAGE_ASPECT_RATIO + Math.sin(edgeAngle) / 2;
  const requestedWidth =
    availableHeight && activeLayout === "desktop" && !isLandscape
      ? Math.max(1, Math.min(faceWidth, (availableHeight - hoverLift - 4) / raisedHeightPerPixel))
      : faceWidth;
  // Include both rotated corners plus a small gutter when sizing a spread fan.
  const extent =
    1 +
    (2 * Math.sin(Math.PI / 20)) / STANDARD_CARD_IMAGE_ASPECT_RATIO +
    0.7 * Math.max(0, entities.length - 1);
  const cardW =
    spread && fanBounds.width
      ? Math.min(
          requestedWidth,
          Math.max(Math.min(requestedWidth, 72), (fanBounds.width - 8) / extent),
        )
      : requestedWidth;
  const cardH = cardW / STANDARD_CARD_IMAGE_ASPECT_RATIO;
  const fanContainerHeight = isLandscape ? cardW * 0.9 : cardH + 8;
  const [activeId, setActiveId] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();

  function renderControl(
    entity: SimulatorEntity,
    index: number,
    faceDensity: "compact" | "normal",
  ) {
    if (renderCard) return renderCard(projectSimulatorEntityForFace(entity), index);
    const position = entity.face === "hidden" ? undefined : selectionOrder?.get(entity.id);
    return (
      <ZoneCardFace
        entity={entity}
        density={faceDensity}
        className="relative"
        selectedId={selectedId}
        highlighted={highlightedIds?.has(entity.id)}
        interactionStateFor={interactionStateFor}
        onSelect={onSelect}
        onPlay={onPlay}
        draggable
        name={
          position !== undefined
            ? `${entity.title}, position ${position} of ${selectionOrder?.size}`
            : undefined
        }
      >
        {position !== undefined ? (
          <span
            className="absolute right-1 top-1 z-20 grid size-6 place-items-center rounded-full bg-[var(--prompt-accent)] text-xs font-bold text-black"
            aria-hidden="true"
          >
            {position}
          </span>
        ) : null}
      </ZoneCardFace>
    );
  }

  if (activeLayout === "mobile") {
    return (
      <div
        className="card-fan-mobile flex min-w-0 overflow-x-auto pb-2 pt-1"
        data-active-fan="true"
        style={{
          minHeight: entities.length ? cardH : 0,
          scrollSnapType: "x mandatory",
          overscrollBehaviorInline: "contain",
        }}
        role="list"
        aria-label={ariaLabel}
      >
        <AnimatedEntityCollection>
          {entities.map((entity, i) => {
            const isSelected = entity.id === selectedId;
            return (
              <AnimatedEntitySlot
                key={entity.id}
                entity={entity}
                zoneRef={zone ? { kind: "zone", id: zone.id, ownerId: zone.ownerId } : undefined}
                density="compact"
                className={cx(
                  "card-fan-mobile-item flex-shrink-0 scroll-mx-2 snap-center transition-transform duration-200",
                  i !== 0 && "-ml-3",
                  isSelected && "-translate-y-2",
                )}
                style={{ width: cardW }}
                data-highlighted={
                  entity.face !== "hidden" && highlightedIds?.has(entity.id) ? "true" : undefined
                }
                role="listitem"
              >
                {renderControl(entity, i, "compact")}
              </AnimatedEntitySlot>
            );
          })}
        </AnimatedEntityCollection>
      </div>
    );
  }

  return (
    <div
      className={cx(
        "card-fan-desktop relative flex min-w-0 items-end justify-center",
        isLandscape && "items-center",
      )}
      ref={fanRef}
      data-active-fan="true"
      data-fan-style={fanStyle}
      style={{
        height: entities.length ? fanContainerHeight : 0,
        minWidth: spread && entities.length ? Math.min(requestedWidth, 72) * extent + 8 : undefined,
      }}
      role="list"
      aria-label={ariaLabel}
    >
      <AnimatedEntityCollection>
        {entities.map((entity, i) => {
          const active = activeId === entity.id && entity.face !== "hidden";
          const angle = active ? 0 : computeFanAngle(i, entities.length, fanStyle);
          const offsetX = computeOffsetX(i, entities.length, cardW, fanBounds.width, spread);
          const zIndex = computeZIndex(i, entities.length, selectedId, entities, fanStyle);
          const isSelected = entity.id === selectedId;
          return (
            <AnimatedEntitySlot
              key={entity.id}
              entity={entity}
              zoneRef={zone ? { kind: "zone", id: zone.id, ownerId: zone.ownerId } : undefined}
              density={density}
              className={cx(
                "card-fan-item absolute transition-transform duration-200 ease-out will-change-transform",
                isSelected && "-translate-y-3",
              )}
              style={{
                transform: `translateX(${offsetX}px) rotate(${angle}deg)${active ? ` translateY(-${hoverLift}px) scale(${hoverScale})` : isSelected ? " translateY(-12px)" : ""}`,
                transition: reducedMotion ? "none" : undefined,
                transformOrigin: "center bottom",
                zIndex: active ? 400 : zIndex,
                width: cardW,
              }}
              onMouseEnter={() => setActiveId(entity.id)}
              onMouseLeave={() => setActiveId(null)}
              onFocusCapture={() => setActiveId(entity.id)}
              onBlurCapture={() => setActiveId(null)}
              data-highlighted={
                entity.face !== "hidden" && highlightedIds?.has(entity.id) ? "true" : undefined
              }
              role="listitem"
            >
              {renderControl(entity, i, density)}
            </AnimatedEntitySlot>
          );
        })}
      </AnimatedEntityCollection>
    </div>
  );
}

function computeFanAngle(index: number, total: number, fanStyle: FanStyle): number {
  if (total <= 1) return 0;
  const maxAngle = fanStyle === "shallow" ? Math.min(12, total * 2.25) : Math.min(18, total * 3);
  const step = maxAngle / Math.max(1, total - 1);
  return (index - (total - 1) / 2) * step;
}

function computeOverlapFactor(total: number): number {
  if (total <= 3) return 0.78;
  if (total <= 6) return 0.65;
  if (total <= 10) return 0.5;
  if (total <= 15) return 0.38;
  return 0.28;
}

function computeOffsetX(
  index: number,
  total: number,
  cardW: number,
  availableWidth: number,
  spread: boolean,
): number {
  if (total <= 1) return 0;
  const overlap = spread ? 0.7 : computeOverlapFactor(total);
  const naturalStep = cardW * overlap;
  // Keep edge cards reachable inside their owner, including narrow split layouts.
  const step =
    availableWidth > 0
      ? Math.min(
          naturalStep,
          Math.max(
            0,
            availableWidth -
              cardW -
              2 * ((cardW / STANDARD_CARD_IMAGE_ASPECT_RATIO) * Math.sin(Math.PI / 20) + 4),
          ) /
            (total - 1),
        )
      : naturalStep;
  return (index - (total - 1) / 2) * step;
}

function computeZIndex(
  index: number,
  total: number,
  selectedId: string | undefined,
  entities: SimulatorEntity[],
  fanStyle: FanStyle,
): number {
  // A spread exposes the left edge of each card, where titles and action labels begin.
  const base =
    fanStyle === "spread" ? index : Math.round(100 - Math.abs(index - (total - 1) / 2) * 10);
  if (selectedId && entities[index]?.id === selectedId) return base + 200;
  return base;
}
