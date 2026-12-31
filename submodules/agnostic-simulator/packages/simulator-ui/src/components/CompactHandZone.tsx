import type { SimulatorEntity, SimulatorZone } from "@tcg/simulator-contract";

import { AnimatedEntityCollection, AnimatedEntitySlot } from "../animation";
import { type ZoneCardInput, ZoneCardFace, zoneCardAttributes } from "./ZoneCardFace";

export interface CompactHandZoneProps extends ZoneCardInput {
  entities: SimulatorEntity[];
  ariaLabel?: string;
  onPlay?: (entity: SimulatorEntity) => void;
  zone?: SimulatorZone;
}

const COMPACT_CARD_WIDTH = 60;
const COMPACT_CARD_SCALE = 0.88;

export function CompactHandZone({
  entities,
  selectedId,
  interactionStateFor,
  ariaLabel = "Hand zone",
  onSelect,
  onPlay,
  zone,
}: CompactHandZoneProps) {
  const cardStep = computeCardStep(entities.length);
  const spreadWidth =
    entities.length <= 1
      ? COMPACT_CARD_WIDTH
      : COMPACT_CARD_WIDTH + (entities.length - 1) * cardStep;
  const stageWidth = spreadWidth + 12;

  return (
    <div
      className="compact-hand-zone min-h-0 min-w-0 overflow-x-auto overflow-y-hidden"
      role="list"
      aria-label={ariaLabel}
    >
      <div className="relative" style={{ minWidth: stageWidth, height: entities.length ? 88 : 0 }}>
        <AnimatedEntityCollection>
          {entities.map((entity, index) => {
            const selected = entity.id === selectedId;
            const offsetX = computeOffsetX(index, entities.length, cardStep);
            const angle = computeAngle(index, entities.length);
            return (
              <AnimatedEntitySlot
                key={entity.id}
                entity={entity}
                zoneRef={zone ? { kind: "zone", id: zone.id, ownerId: zone.ownerId } : undefined}
                density="mini"
                className="compact-hand-card absolute bottom-0 transition-transform duration-200 ease-out will-change-transform"
                {...zoneCardAttributes(entity)}
                style={{
                  left: "50%",
                  transform: `translateX(${offsetX - COMPACT_CARD_WIDTH / 2}px) translateY(${selected ? -6 : 0}px) rotate(${angle}deg) scale(${COMPACT_CARD_SCALE})`,
                  transformOrigin: "center 116%",
                  zIndex: computeZIndex(index, entities.length, selected),
                }}
                role="listitem"
              >
                <ZoneCardFace
                  entity={entity}
                  density="mini"
                  selectedId={selectedId}
                  interactionStateFor={interactionStateFor}
                  draggable
                  onSelect={onSelect}
                  onPlay={onPlay}
                />
              </AnimatedEntitySlot>
            );
          })}
        </AnimatedEntityCollection>
      </div>
    </div>
  );
}

function computeAngle(index: number, total: number): number {
  if (total <= 1) return 0;
  const maxAngle = Math.min(22, total * 3.5);
  const step = maxAngle / Math.max(1, total - 1);
  return (index - (total - 1) / 2) * step;
}

function computeCardStep(total: number): number {
  if (total <= 1) return 0;
  return Math.max(34, Math.min(44, 360 / Math.max(1, total - 1)));
}

function computeOffsetX(index: number, total: number, cardStep: number): number {
  if (total <= 1) return 0;
  return (index - (total - 1) / 2) * cardStep;
}

function computeZIndex(index: number, total: number, selected: boolean): number {
  const centerDistance = Math.abs(index - (total - 1) / 2);
  const base = Math.round(100 - centerDistance * 8);
  return selected ? base + 200 : base;
}
