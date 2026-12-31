import type { SimulatorEntity, SimulatorZone } from "@tcg/simulator-contract";

import { AnimatedZoneSlot } from "../animation";
import type { ZoneCardInput } from "./ZoneCardFace";
import { CardGrid } from "./CardGrid";
import { CardRow } from "./CardRow";
import { CardStack } from "./CardStack";
import { CompactHandZone } from "./CompactHandZone";
import { HandZone } from "./HandZone";

export interface CardZoneProps extends ZoneCardInput {
  zone: SimulatorZone | undefined;
  entities: SimulatorEntity[];
  entityCount: number;
  emptyLabel?: string;
  compact?: boolean;
  ariaLabel?: string;
}

export function CardZone({
  zone,
  entities,
  entityCount,
  emptyLabel,
  compact = false,
  ariaLabel,
  selectedId,
  interactionStateFor,
  onSelect,
}: CardZoneProps) {
  const resolvedEmptyLabel = emptyLabel ?? "Card zone";

  const input = { entities, zone, selectedId, interactionStateFor, onSelect };
  if (zone?.layoutHint === "stack") {
    return (
      <CardStack
        {...input}
        entityCount={entityCount}
        label={zone.label}
        emptyLabel={resolvedEmptyLabel}
      />
    );
  }

  // HandZone and CardStack already own their animation anchor. Other
  // layouts need exactly one zone registration around their entity slots.
  if (zone?.layoutHint === "fan" && !compact) {
    return <HandZone {...input} ariaLabel={ariaLabel} />;
  }

  const contents =
    zone?.layoutHint === "row" ? (
      <CardRow
        {...input}
        emptyLabel={resolvedEmptyLabel}
        density={compact ? "mini" : "normal"}
        wrap={false}
        ariaLabel={ariaLabel}
      />
    ) : zone?.layoutHint === "fan" && entities.length > 0 ? (
      <CompactHandZone {...input} ariaLabel={ariaLabel} />
    ) : (
      <CardGrid
        {...input}
        emptyLabel={resolvedEmptyLabel}
        countLabel={String(entityCount)}
        ariaLabel={ariaLabel}
        compact={compact}
        density={compact ? "compact" : "normal"}
      />
    );
  return zone ? (
    <AnimatedZoneSlot animationRef={{ kind: "zone", id: zone.id, ownerId: zone.ownerId }}>
      {contents}
    </AnimatedZoneSlot>
  ) : (
    contents
  );
}
