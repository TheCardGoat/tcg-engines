import type { SimulatorEntity } from "@tcg/simulator-contract";
import { createContext, useContext, type MouseEvent, type ReactNode } from "react";
import { SimulatorEntityVisual } from "../animation";
import { cx } from "../class-names";
import {
  cardInteractionStateFromFlags,
  type CardInteractionStateResolver,
} from "../interactions/card-interaction";
import { CardInteractionFrame } from "./CardInteractionFrame";

export interface ZoneCardInput {
  selectedId?: string;
  interactionStateFor?: CardInteractionStateResolver;
  onSelect?: (entity: SimulatorEntity) => void;
}

export interface ZoneCardPointerEvents {
  onHoverEnter?: (entity: SimulatorEntity) => void;
  onHoverLeave?: (entity: SimulatorEntity) => void;
  onContextMenu?: (entity: SimulatorEntity, event: MouseEvent) => void;
}

/** Pass the result of useInteractionBoard only around the live zones.
 * Copies in inspectors and secondary pickers must stay outside this scope. */
export const ZoneCardTargetsContext = createContext<{
  candidateIds: ReadonlySet<string>;
  selectedIds: ReadonlySet<string>;
  selectEntity: (id: string) => void;
} | null>(null);

/** The animation registry keeps its internal key, even for concealed cards. */
export function zoneCardAttributes(entity: SimulatorEntity) {
  const id = entity.face === "hidden" ? undefined : entity.id;
  return {
    "data-entity-id": id,
    "data-sim-entity-id": id,
    "data-card-layout-id": id,
    "data-card-id": id,
    "data-card-states": id ? entity.states.join(" ") : "hidden",
  };
}

interface ZoneCardFaceProps extends ZoneCardInput, ZoneCardPointerEvents {
  entity: SimulatorEntity;
  density: "mini" | "compact" | "normal" | "large";
  framed?: boolean;
  fill?: boolean;
  className?: string;
  name?: string;
  disabled?: boolean;
  highlighted?: boolean;
  draggable?: boolean;
  onPlay?: (entity: SimulatorEntity) => void;
  renderControl?: (visual: ReactNode) => ReactNode;
  children?: ReactNode;
}

/** One input owner per card. Passive faces can be enhanced by the context menu
 * controller. Eligible targets use the current draft instead of normal actions. */
export function ZoneCardFace({
  entity,
  density,
  framed = true,
  fill,
  selectedId,
  interactionStateFor,
  onSelect,
  onHoverEnter,
  onHoverLeave,
  onContextMenu,
  onPlay,
  draggable,
  disabled,
  highlighted,
  name,
  className,
  renderControl,
  children,
}: ZoneCardFaceProps) {
  const targets = useContext(ZoneCardTargetsContext);
  const target = entity.face !== "hidden" && targets?.candidateIds.has(entity.id) ? targets : null;
  const state = target
    ? cardInteractionStateFromFlags({
        targetable: true,
        selected: target.selectedIds.has(entity.id),
      })
    : (interactionStateFor?.(entity) ??
      cardInteractionStateFromFlags({
        selected: entity.id === selectedId,
        actionable: highlighted,
      }));
  const selected = state.kind === "selected";
  const visual = (
    <SimulatorEntityVisual
      entity={entity}
      density={density}
      faceProps={fill ? { fill: true } : undefined}
    />
  );
  const face =
    framed || target ? (
      <CardInteractionFrame state={state} inset={!!target}>
        {visual}
      </CardInteractionFrame>
    ) : (
      visual
    );
  if (renderControl) return renderControl(face);

  const props = {
    className: cx("block", fill && "size-full", selected && "is-selected", className),
    onMouseEnter: onHoverEnter && (() => onHoverEnter(entity)),
    onMouseLeave: onHoverLeave && (() => onHoverLeave(entity)),
    onContextMenu: onContextMenu && ((event: MouseEvent) => onContextMenu(entity, event)),
  };
  if (!target && !onSelect && !onPlay)
    return (
      <div {...props}>
        {face}
        {children}
      </div>
    );
  return (
    <button
      type="button"
      {...props}
      data-sim-entity-id={entity.face !== "hidden" ? entity.id : undefined}
      aria-label={
        entity.face === "hidden"
          ? "Hidden card"
          : target
            ? `${name ?? entity.title}, ${selected ? "Selected target" : "Valid target"}`
            : name
      }
      aria-pressed={selected}
      disabled={disabled}
      draggable={draggable && entity.face !== "hidden" && !target}
      onClick={(event) => {
        if (target) target.selectEntity(entity.id);
        else if (onSelect) onSelect(entity);
        else if (event.detail === 0) onPlay?.(entity);
      }}
      onDoubleClick={!target && onPlay ? () => onPlay(entity) : undefined}
    >
      {face}
      {children}
    </button>
  );
}
