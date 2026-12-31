import type { SimulatorEntity, SimulatorZone } from "@tcg/simulator-contract";

import { cx } from "../class-names";
import { AnimatedEntityCollection, AnimatedEntitySlot } from "../animation";
import { EmptyZone } from "./EmptyZone";
import { type ZoneCardInput, ZoneCardFace, zoneCardAttributes } from "./ZoneCardFace";

export interface CardRowProps extends ZoneCardInput {
  entities: SimulatorEntity[];
  emptyLabel?: string;
  density?: "mini" | "compact" | "normal" | "large";
  wrap?: boolean;
  ariaLabel?: string;
  zone?: SimulatorZone;
}

export function CardRow({
  entities,
  emptyLabel = "No cards",
  density = "compact",
  wrap = true,
  ariaLabel,
  selectedId,
  interactionStateFor,
  onSelect,
  zone,
}: CardRowProps) {
  const rowClass = cx(
    "card-row mt-2 flex min-w-0 items-stretch gap-2 [overscroll-behavior-inline:contain]",
    wrap ? "flex-wrap overflow-x-visible" : "overflow-x-auto",
  );

  return (
    <div
      className={rowClass}
      data-card-density={density}
      data-card-wrap={wrap}
      data-zone-layout="row"
      role={ariaLabel ? "list" : undefined}
      aria-label={ariaLabel}
    >
      <AnimatedEntityCollection>
        {entities.length > 0 ? (
          entities.map((entity) => {
            const visible = entity.face !== "hidden";
            return (
              <AnimatedEntitySlot
                key={entity.id}
                entity={entity}
                zoneRef={zone ? { kind: "zone", id: zone.id, ownerId: zone.ownerId } : undefined}
                density={density}
                className="min-w-0 flex-shrink-0"
                {...zoneCardAttributes(entity)}
                role={ariaLabel ? "listitem" : undefined}
                aria-label={ariaLabel ? (visible ? entity.title : "Hidden card") : undefined}
              >
                <ZoneCardFace
                  entity={entity}
                  density={density}
                  selectedId={selectedId}
                  interactionStateFor={interactionStateFor}
                  onSelect={onSelect}
                />
              </AnimatedEntitySlot>
            );
          })
        ) : (
          <EmptyZone label={emptyLabel} />
        )}
      </AnimatedEntityCollection>
    </div>
  );
}
