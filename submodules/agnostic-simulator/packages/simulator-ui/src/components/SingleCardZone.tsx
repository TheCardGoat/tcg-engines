import type { SimulatorEntity, SimulatorZone } from "@tcg/simulator-contract";
import type { CSSProperties } from "react";

import { cx } from "../class-names";
import { AnimatedEntityCollection, AnimatedEntitySlot, AnimatedZoneSlot } from "../animation";
import { EmptyZone } from "./EmptyZone";
import { type ZoneCardInput, ZoneCardFace } from "./ZoneCardFace";

export interface SingleCardZoneProps extends ZoneCardInput {
  zone: SimulatorZone | undefined;
  entities: SimulatorEntity[];
  entityCount: number;
  label?: string;
  emptyLabel?: string;
  density?: "mini" | "compact" | "normal";
  showCount?: boolean;
  /** Stretch through the animation anchors into a slot sized by the game. */
  fill?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function SingleCardZone({
  zone,
  entities,
  entityCount,
  label,
  emptyLabel,
  density = "mini",
  selectedId,
  interactionStateFor,
  showCount = false,
  fill,
  className,
  style,
  onSelect,
}: SingleCardZoneProps) {
  const entity = entityCount > 0 ? entities[0] : undefined;
  const visible = entity?.face === "hidden" ? undefined : entity;
  const resolvedLabel = label ?? zone?.label ?? "Card slot";
  const resolvedEmptyLabel = emptyLabel ?? resolvedLabel;
  const contents = (
    <div
      className={cx(
        "single-card-zone relative grid place-items-center overflow-hidden rounded-lg border border-[var(--board-border)] bg-[var(--board-surface-soft)] p-2 text-[var(--board-text)]",
        fill ? "size-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]" : "min-h-[106px] w-[76px]",
        className,
      )}
      style={style}
      data-testid={`${zone?.id ?? resolvedLabel}-single-card-zone`}
      data-zone-id={zone?.id}
      data-sim-zone-id={zone?.id}
      data-zone-layout="single-card"
      data-card-id={visible?.id}
      data-sim-entity-id={visible?.id}
      data-card-states={entity?.face === "hidden" ? "hidden" : visible?.states.join(" ")}
      data-count={entityCount}
      role="group"
      aria-label={`${resolvedLabel}, ${entityCount} ${entityCount === 1 ? "card" : "cards"}`}
    >
      <AnimatedEntityCollection>
        {entity ? (
          <AnimatedEntitySlot
            entity={entity}
            density={density}
            zoneRef={zone ? { kind: "zone", id: zone.id, ownerId: zone.ownerId } : undefined}
            className={fill ? "size-full min-h-0 min-w-0" : undefined}
          >
            <ZoneCardFace
              entity={entity}
              density={density}
              fill={fill}
              interactionStateFor={interactionStateFor}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          </AnimatedEntitySlot>
        ) : (
          <EmptyZone
            label={resolvedEmptyLabel}
            count={showCount ? entityCount.toString() : undefined}
          />
        )}
      </AnimatedEntityCollection>
      {showCount && entityCount > 1 && (
        <span className="absolute bottom-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--game-accent)] px-1 text-[11px] font-black leading-none text-white">
          {entityCount}
        </span>
      )}
    </div>
  );

  return zone ? (
    <AnimatedZoneSlot
      className={fill ? "size-full min-h-0 min-w-0" : undefined}
      animationRef={{ kind: "zone", id: zone.id, ownerId: zone.ownerId }}
    >
      {contents}
    </AnimatedZoneSlot>
  ) : (
    contents
  );
}
