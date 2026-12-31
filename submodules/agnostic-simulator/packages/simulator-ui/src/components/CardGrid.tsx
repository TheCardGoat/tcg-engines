import type { SimulatorEntity, SimulatorZone } from "@tcg/simulator-contract";
import type { ReactNode } from "react";

import { cx } from "../class-names";
import { AnimatedEntityCollection, AnimatedEntitySlot } from "../animation";
import { EmptyZone } from "./EmptyZone";
import { CardInspector } from "./CardInspector";
import { type ZoneCardInput, ZoneCardFace, zoneCardAttributes } from "./ZoneCardFace";
import { projectSimulatorEntityForFace } from "./entity-visibility";

export interface CardGridProps extends ZoneCardInput {
  /** Optional input adapter; keeps shared card art and selection feedback inside a host drag target. */
  renderCard?: (entity: SimulatorEntity, visual: ReactNode) => ReactNode;
  entities: SimulatorEntity[];
  emptyLabel?: string;
  countLabel?: string;
  density?: "compact" | "normal" | "large";
  compact?: boolean;
  ariaLabel?: string;
  disabledEntityIds?: ReadonlySet<string>;
  /** Show the shared card inspector when a card is clicked. */
  inspectable?: boolean;
  /** Number of equal-width columns to render instead of the responsive default. */
  columns?: number;
  /** Report the card currently hovered or keyboard-focused without changing selection. */
  onPreviewChange?: (entity: SimulatorEntity) => void;
  /** Clear an external preview when its card loses hover or keyboard focus. */
  onPreviewEnd?: () => void;
  /** Keep card names visible when recognition is part of the choice. */
  showTitles?: boolean;
  /** Override the visible card button name when the face and caption repeat the same information. */
  getCardLabel?: (entity: SimulatorEntity) => string;
  /** Number of interchangeable copies represented by each displayed tile. */
  copyCounts?: ReadonlyMap<string, number>;
  /** Let a containing surface own scrolling when it needs a fixed vertical viewport. */
  scrollable?: boolean;
  /**
   * Inventory views can duplicate an entity already mounted on the board.
   * Keep those copies outside the animation registry so board transitions
   * cannot suppress the viewer's card.
   */
  animated?: boolean;
  zone?: SimulatorZone;
}

const CARD_GRID_MIN_HEIGHT_CLASS: Record<NonNullable<CardGridProps["density"]>, string> = {
  compact: "min-h-[134px]",
  normal: "min-h-[157px]",
  large: "min-h-[190px]",
};

export function CardGrid({
  entities,
  emptyLabel = "Empty zone",
  countLabel,
  density = "normal",
  compact = false,
  ariaLabel,
  selectedId,
  interactionStateFor,
  onSelect,
  disabledEntityIds = new Set<string>(),
  inspectable = false,
  columns,
  onPreviewChange,
  onPreviewEnd,
  showTitles = false,
  getCardLabel,
  copyCounts,
  scrollable = true,
  animated = true,
  zone,
  renderCard,
}: CardGridProps) {
  const cardDensity = compact ? "mini" : density;
  // Keep the visual's full accessible name for same-title variants.
  // A title alone can hide differences such as pitch or ownership.
  const titles = new Set<string>();
  const repeated = new Set<string>();
  if (getCardLabel) {
    for (const entity of entities) {
      if (entity.face === "hidden") continue;
      if (titles.has(entity.title)) repeated.add(entity.title);
      titles.add(entity.title);
    }
  }
  const gridClass = cx(
    "card-grid grid items-stretch gap-2",
    scrollable ? "overflow-auto" : "overflow-visible",
    compact ? "min-h-0" : CARD_GRID_MIN_HEIGHT_CLASS[density],
    density === "large"
      ? "grid-cols-[repeat(auto-fit,minmax(148px,1fr))]"
      : compact
        ? "grid-cols-[repeat(auto-fit,minmax(82px,max-content))]"
        : "grid-cols-[repeat(auto-fit,minmax(118px,1fr))]",
  );

  return (
    <div
      className={gridClass}
      data-card-density={density}
      role={ariaLabel ? "list" : undefined}
      aria-label={ariaLabel}
      style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
    >
      <AnimatedEntityCollection>
        {entities.length > 0 ? (
          entities.map((entity, index) => {
            const visible = entity.face !== "hidden";
            const card = (
              <ZoneCardFace
                entity={entity}
                density={cardDensity}
                selectedId={selectedId}
                interactionStateFor={interactionStateFor}
                name={visible && !repeated.has(entity.title) ? getCardLabel?.(entity) : undefined}
                disabled={disabledEntityIds.has(entity.id)}
                onSelect={onSelect}
                className="group w-full text-left disabled:cursor-not-allowed disabled:opacity-50"
                renderControl={
                  renderCard
                    ? (visual) => renderCard(projectSimulatorEntityForFace(entity), visual)
                    : inspectable && visible
                      ? (visual) => <CardInspector entity={entity}>{visual}</CardInspector>
                      : undefined
                }
              >
                {showTitles && visible ? (
                  <span className="mt-2 line-clamp-2 min-h-8 text-center text-xs font-bold leading-tight text-[var(--board-text,#f8fbff)] group-hover:text-[var(--game-accent,#f5e642)]">
                    {entity.title}
                  </span>
                ) : null}
              </ZoneCardFace>
            );
            const copyCount = visible ? (copyCounts?.get(entity.id) ?? 1) : 1;
            const copyLabel =
              copyCount > 1 ? (
                <div className="card-grid-copy-count mt-1 text-center text-xs font-bold text-[var(--board-text,#f8fbff)]">
                  {copyCount} copies
                </div>
              ) : null;
            const sharedProps = {
              "aria-label": ariaLabel
                ? entity.face === "hidden"
                  ? "Hidden card"
                  : copyCount > 1
                    ? `${entity.title}, ${copyCount} copies`
                    : entity.title
                : undefined,
              "aria-posinset": ariaLabel ? index + 1 : undefined,
              "aria-setsize": ariaLabel ? entities.length : undefined,
              ...zoneCardAttributes(entity),
              className: "min-w-0 w-full justify-self-start",
              onMouseEnter: visible && onPreviewChange ? () => onPreviewChange(entity) : undefined,
              onMouseLeave: onPreviewEnd,
              onFocus: visible && onPreviewChange ? () => onPreviewChange(entity) : undefined,
              onBlur: onPreviewEnd,
              role: ariaLabel ? "listitem" : undefined,
            };

            return animated ? (
              <AnimatedEntitySlot
                key={entity.id}
                entity={entity}
                zoneRef={zone ? { kind: "zone", id: zone.id, ownerId: zone.ownerId } : undefined}
                density={cardDensity}
                {...sharedProps}
              >
                {card}
                {copyLabel}
              </AnimatedEntitySlot>
            ) : (
              <div key={entity.id} {...sharedProps}>
                {card}
                {copyLabel}
              </div>
            );
          })
        ) : (
          <EmptyZone label={emptyLabel} count={countLabel} />
        )}
      </AnimatedEntityCollection>
    </div>
  );
}
