import type {
  SimulatorDeckReveal,
  SimulatorDeckRevealCard,
  SimulatorEntity,
  SimulatorZone,
} from "@tcg/simulator-contract";
import type { ReactNode } from "react";

import { hiddenCardEntity } from "./entity-visibility";
import { CardPile } from "./CardPile";
import { DeckRevealShelf } from "./DeckRevealShelf";

export interface DeckStackZoneProps {
  zone: SimulatorZone | undefined;
  entities: SimulatorEntity[];
  entityCount: number;
  label?: string;
  emptyLabel?: string;
  density?: "mini" | "compact";
  selectedId?: string;
  reveal?: SimulatorDeckReveal;
  /** Physical board side used as the preferred direction for reveal detail. */
  revealPreferredSide?: "top" | "bottom";
  /**
   * Host-owned presentation for one revealed card in the reveal popover; see
   * {@link DeckRevealShelfProps.renderCard}.
   */
  renderRevealedCard?: (
    card: SimulatorDeckRevealCard,
    entity: SimulatorEntity,
    index: number,
  ) => ReactNode;
  className?: string;
  fill?: boolean;
  onSelect?: (entity: SimulatorEntity) => void;
  renderTopEntity?: (entity: SimulatorEntity) => ReactNode;
}

export function DeckStackZone({
  zone,
  entities,
  entityCount,
  label,
  emptyLabel,
  density = "mini",
  selectedId,
  reveal,
  revealPreferredSide,
  renderRevealedCard,
  className,
  fill,
  onSelect,
  renderTopEntity,
}: DeckStackZoneProps) {
  const sourceEntity = entities[0];
  const resolvedLabel = label ?? zone?.label ?? "Deck";
  return (
    <CardPile
      layout="deck-stack"
      zone={zone}
      label={resolvedLabel}
      top={entityCount > 0 ? toFacedownEntity(sourceEntity, zone, resolvedLabel) : undefined}
      entityCount={entityCount}
      emptyLabel={emptyLabel}
      density={density}
      className={className}
      fill={fill}
      selectedId={selectedId}
      onSelect={sourceEntity && onSelect ? () => onSelect(sourceEntity) : undefined}
      renderTopEntity={renderTopEntity}
    >
      <DeckRevealShelf
        reveal={reveal ?? zone?.deckReveal}
        compact
        preferredSide={revealPreferredSide}
        renderCard={renderRevealedCard}
        className="absolute right-1 top-1 z-20"
      />
    </CardPile>
  );
}

function toFacedownEntity(
  entity: SimulatorEntity | undefined,
  zone: SimulatorZone | undefined,
  label: string,
): SimulatorEntity {
  return {
    ...hiddenCardEntity(entity?.backImageUrl, entity?.hiddenBackLayout),
    // Only the animation and selection layers need these identifiers.
    id: entity?.id ?? `${zone?.id ?? label}-facedown-top`,
    ownerId: entity?.ownerId ?? zone?.ownerId ?? "unknown",
    states: ["hidden"],
  };
}
