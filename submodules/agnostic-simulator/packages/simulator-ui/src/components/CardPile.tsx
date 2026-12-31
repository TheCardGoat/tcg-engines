import type { SimulatorEntity, SimulatorZone } from "@tcg/simulator-contract";
import type { ReactNode } from "react";
import { cx } from "../class-names";
import { AnimatedEntityCollection, AnimatedEntitySlot, AnimatedZoneSlot } from "../animation";
import { projectSimulatorEntityForFace } from "./entity-visibility";
import { ZoneCardFace, type ZoneCardInput, type ZoneCardPointerEvents } from "./ZoneCardFace";
import { EmptyZone } from "./EmptyZone";

export interface CardPileProps extends ZoneCardInput, ZoneCardPointerEvents {
  layout: "deck-stack" | "discard-pile" | "stack";
  zone: SimulatorZone | undefined;
  label: string;
  entityCount: number;
  top?: SimulatorEntity;
  emptyLabel?: string;
  showEmptyState?: boolean;
  density?: "mini" | "compact";
  className?: string;
  /** Stretch through the animation anchors into a slot sized by the game. */
  fill?: boolean;
  renderTopEntity?: (entity: SimulatorEntity) => ReactNode;
  children?: ReactNode;
}

/** One animation anchor and one input owner. The caller projects the top face
 * before it reaches any renderer, including a custom renderTopEntity. */
export function CardPile({
  layout,
  zone,
  label,
  top,
  entityCount,
  density = "mini",
  className,
  emptyLabel = label,
  showEmptyState = true,
  children,
  renderTopEntity,
  fill,
  ...input
}: CardPileProps) {
  const stack = layout === "stack";
  const deck = layout === "deck-stack";
  const base = stack ? "card-stack" : deck ? "deck-stack-zone" : "discard-pile-zone";
  const anchor = zone ? { kind: "zone" as const, id: zone.id, ownerId: zone.ownerId } : undefined;
  const contents = (
    <div
      className={cx(
        base,
        "relative grid text-[var(--board-text)]",
        fill
          ? "size-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]"
          : stack
            ? "min-h-[106px] w-[70px]"
            : "min-h-[118px] w-[78px] content-start justify-items-center",
        stack
          ? "p-0"
          : "rounded-lg border border-[var(--board-border)] bg-[var(--board-surface-soft)] px-[9px] pb-[18px] pt-1",
        !stack && (deck ? "overflow-visible" : "overflow-hidden"),
        className,
      )}
      data-testid={`${zone?.id ?? label}-stack`}
      data-zone-id={zone?.id}
      data-sim-zone-id={zone?.id}
      data-zone-layout={layout}
      data-count={entityCount}
      role="group"
      aria-label={`${label}, ${entityCount} ${entityCount === 1 ? "card" : "cards"}`}
    >
      <AnimatedEntityCollection>
        {entityCount > 0 && top ? (
          <>
            {(stack || deck || entityCount > 1) && (
              <span
                className={cx(
                  `${base}-layers`,
                  "pointer-events-none absolute border border-white/25 bg-slate-950/20",
                  stack
                    ? "inset-[5px_-5px_-5px_5px] rounded-[7px]"
                    : deck
                      ? "inset-[8px_8px_23px_13px] rounded-md"
                      : "inset-[9px_7px_22px_12px] rounded-md",
                )}
                aria-hidden="true"
              />
            )}
            <AnimatedEntitySlot
              entity={top}
              density={density}
              zoneRef={anchor}
              className={cx(!stack && `${base}-entity`, fill && "size-full min-h-0 min-w-0")}
            >
              {renderTopEntity ? (
                renderTopEntity(projectSimulatorEntityForFace(top))
              ) : (
                <ZoneCardFace
                  {...input}
                  entity={top}
                  density={density}
                  framed={!deck}
                  fill={fill}
                />
              )}
            </AnimatedEntitySlot>
          </>
        ) : showEmptyState ? (
          <EmptyZone label={emptyLabel} count={String(entityCount)} />
        ) : null}
      </AnimatedEntityCollection>
      <span
        className={
          stack
            ? "card-stack-count absolute bottom-[17px] right-[-8px] grid h-6 min-w-7 place-items-center rounded-[7px] border border-white/30 bg-black/70 px-1 text-[15px] font-black leading-none text-white"
            : "tabletop-pile-count absolute bottom-[27px] right-1 grid h-[22px] min-w-[26px] place-items-center rounded-[7px] border border-white/30 bg-black/70 px-1 text-[13px] font-black leading-none text-white"
        }
      >
        {entityCount}
      </span>
      {children}
      <span
        className={
          stack
            ? "card-stack-label absolute bottom-[-6px] left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-extrabold uppercase text-[var(--board-muted)]"
            : "tabletop-pile-label absolute bottom-[3px] left-1/2 max-w-[calc(100%-10px)] -translate-x-1/2 overflow-hidden text-ellipsis whitespace-nowrap text-[10px] font-extrabold uppercase text-[var(--board-muted)]"
        }
      >
        {label}
      </span>
    </div>
  );
  return anchor ? (
    <AnimatedZoneSlot
      animationRef={anchor}
      className={fill ? "size-full min-h-0 min-w-0" : undefined}
    >
      {contents}
    </AnimatedZoneSlot>
  ) : (
    contents
  );
}
