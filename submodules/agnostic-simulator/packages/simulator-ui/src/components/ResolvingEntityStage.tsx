import {
  useCallback,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useCardStageTravel, type CardStageTravel } from "./use-card-stage-travel";
import type { SimulatorEntity } from "@tcg/simulator-contract";

import { CardFace } from "./CardFace";
import { entityDataAttributes, projectSimulatorEntityForFace } from "./entity-visibility";
import { useAnimationNode } from "../animation/hooks/useAnimationNode";
import {
  useSimulatorEntityRenderer,
  type SimulatorEntityVisualProps,
} from "../animation/provider/contexts";
import styles from "./ResolvingEntityStage.module.css";

export interface ResolvingEntityStageProps {
  readonly entity: SimulatorEntity | null;
  readonly active: boolean;
  readonly entityRenderer?: ComponentType<SimulatorEntityVisualProps>;
  readonly onInspect?: (entity: SimulatorEntity) => void;
  readonly anchorId: string;
  readonly label: string;
  readonly showLabel?: boolean;
  readonly className?: string;
  readonly labelClassName?: string;
  readonly entityClassName?: string;
  readonly testId?: string;
  readonly elevated?: boolean;
  readonly exiting?: boolean;
  readonly travel?: CardStageTravel;
  readonly movable?: boolean;
  readonly side?: "left" | "right";
  readonly stack?: {
    depth: number;
    ownerLabel?: string;
    previewed: boolean;
    onPreview: (active: boolean) => void;
    offset: { x: number; y: number };
    onMove: (offset: { x: number; y: number }) => void;
    chrome?: ReactNode;
  };
}

/**
 * Shared, privacy-safe stage for a card or token whose effect is resolving.
 * The renderer only receives the viewer-authorized entity projection.
 */
export function ResolvingEntityStage({
  entity,
  active,
  entityRenderer,
  onInspect,
  anchorId,
  label,
  showLabel = true,
  className,
  labelClassName,
  entityClassName,
  testId = "resolving-entity-stage",
  elevated = false,
  exiting = false,
  side,
  travel,
  movable = false,
  stack,
}: ResolvingEntityStageProps) {
  const registered = useSimulatorEntityRenderer();
  const EntityRenderer = entityRenderer ?? registered;
  const anchorRef = useAnimationNode(
    { kind: "anchor", id: anchorId },
    { presence: "present", density: "normal" },
  );
  const [travelNode, setTravelNode] = useState<HTMLElement | null>(null);
  const stageRef = useCallback(
    (node: HTMLDivElement | null) => {
      anchorRef(node);
      setTravelNode(node);
    },
    [anchorRef],
  );
  // Keep the same entrance animation when a draft becomes a committed public spell.
  const carriedTravel = useRef(travel);
  if (travel) carriedTravel.current = travel;
  const effectiveTravel = travel ?? carriedTravel.current;
  useCardStageTravel(travelNode, effectiveTravel);
  const wrapper = useRef<HTMLDivElement>(null);
  const [individualOffset, setIndividualOffset] = useState({ x: 0, y: 0 });
  const offset = stack?.offset ?? individualOffset;
  const setOffset = stack?.onMove ?? setIndividualOffset;
  const rear = !!stack?.depth;
  const [moving, setMoving] = useState(false);
  const grab = useRef<{
    x: number;
    y: number;
    offset: typeof offset;
    rect: DOMRect;
    moved: boolean;
  } | null>(null);
  const suppressInspect = useRef(false);
  const projected = entity
    ? projectSimulatorEntityForFace(entity, entity.face === "hidden" ? "hidden" : "public")
    : null;

  return (
    <div
      ref={wrapper}
      {...entityDataAttributes(projected)}
      className={[
        className,
        elevated && styles.elevated,
        exiting && styles.exiting,
        stack && styles.stacked,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        animation:
          !exiting && (effectiveTravel || moving || offset.x || offset.y) ? "none" : undefined,
        translate:
          !stack && (offset.x || offset.y) ? `${offset.x}px ${offset.y - 18}px` : undefined,
        ...(stack ? ({ "--stack-depth": stack.depth } as CSSProperties) : {}),
      }}
      data-card-presentation-layer={elevated ? "focus" : undefined}
      data-resolution-moving={moving || undefined}
      data-resolution-side={side}
      data-stack-depth={stack?.depth}
      data-stack-preview={stack?.previewed || undefined}
      data-resolution-phase={exiting ? "exiting" : active ? "pending" : "anchor"}
      data-testid={testId}
      data-active={active ? "true" : "false"}
      data-entity-id={projected?.id}
      data-sim-entity-id={projected?.id}
      aria-hidden={!active || exiting}
      aria-label={
        active && !exiting && projected
          ? `${rear ? "Waiting" : label}: ${projected.title}`
          : undefined
      }
    >
      {showLabel ? <span className={labelClassName}>{label}</span> : null}
      <div
        ref={stageRef}
        style={{
          aspectRatio: projected?.imageAspectRatio ?? 5 / 7,
          ...(effectiveTravel ? { transformOrigin: "top left" } : {}),
        }}
        className={[styles.card, entityClassName, elevated && styles.entity]
          .filter(Boolean)
          .join(" ")}
        data-testid={`${testId}-entity`}
        data-sim-anchor-id={anchorId}
      >
        <div inert aria-hidden="true" className={styles.artwork}>
          {projected ? (
            EntityRenderer ? (
              <EntityRenderer
                entity={projected}
                density="normal"
                presentation="stack"
                faceProps={{
                  as: "div",
                  fill: true,
                  fullImageChrome: "edge-to-edge",
                  fullImageFit: "contain",
                }}
              />
            ) : (
              <CardFace
                entity={projected}
                density="normal"
                fill
                fullImageChrome="edge-to-edge"
                fullImageFit="contain"
              />
            )
          ) : null}
        </div>
        {stack?.chrome}
        {stack && projected && stack.ownerLabel && (
          <div className={styles.stackTitle} data-stack-title>
            <i className={styles.stackLink} data-stack-link aria-hidden="true" />
            <span className={styles.stackName}>{projected.title}</span>
            <span className={styles.stackOwner}>{stack.ownerLabel}</span>
          </div>
        )}
        {active && !exiting && projected && projected.face !== "hidden" && onInspect ? (
          <button
            type="button"
            className={rear ? styles.inspectStrip : styles.inspect}
            onPointerEnter={() => rear && stack?.onPreview(true)}
            onPointerLeave={() => rear && stack?.onPreview(false)}
            onFocus={() => rear && stack?.onPreview(true)}
            onBlur={() => rear && stack?.onPreview(false)}
            aria-label={`Inspect ${projected.title}`}
            data-resolution-drag-handle={movable || undefined}
            title={movable ? "Drag to move; click to inspect" : undefined}
            style={
              movable ? { touchAction: "none", cursor: moving ? "grabbing" : "grab" } : undefined
            }
            onPointerDown={(event) => {
              if (!movable || event.button !== 0 || !wrapper.current) return;
              event.preventDefault();
              event.stopPropagation();
              suppressInspect.current = false;
              grab.current = {
                x: event.clientX,
                y: event.clientY,
                offset,
                rect: stack
                  ? stackBounds(wrapper.current)
                  : wrapper.current.getBoundingClientRect(),
                moved: false,
              };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const start = grab.current;
              if (!start) return;
              if (!event.buttons) {
                grab.current = null;
                setMoving(false);
                return;
              }
              event.stopPropagation();
              const dx = event.clientX - start.x,
                dy = event.clientY - start.y;
              if (!start.moved && Math.hypot(dx, dy) < 4) return;
              start.moved = true;
              setMoving(true);
              setOffset({
                x:
                  start.offset.x +
                  Math.max(
                    8 - start.rect.left,
                    Math.min(window.innerWidth - 8 - start.rect.right, dx),
                  ),
                y:
                  start.offset.y +
                  Math.max(
                    8 - start.rect.top,
                    Math.min(window.innerHeight - 8 - start.rect.bottom, dy),
                  ),
              });
            }}
            onPointerUp={(event) => {
              if (!grab.current) return;
              event.stopPropagation();
              suppressInspect.current = grab.current.moved;
              grab.current = null;
              setMoving(false);
              event.currentTarget.releasePointerCapture(event.pointerId);
            }}
            onLostPointerCapture={() => {
              grab.current = null;
              setMoving(false);
            }}
            onPointerCancel={() => {
              grab.current = null;
              setMoving(false);
              suppressInspect.current = true;
            }}
            onClick={(event) => {
              event.stopPropagation();
              if (suppressInspect.current) {
                suppressInspect.current = false;
                return;
              }
              onInspect(projected);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Include the exposed strips and count when clamping the whole stack. */
function stackBounds(front: HTMLElement) {
  const rect = front.getBoundingClientRect();
  const others = Array.from(
    front.parentElement?.querySelectorAll(
      "[data-stack-depth][data-active=true], [data-stack-count], [data-stack-title], [data-stack-status]",
    ) ?? [],
    (node) => node.getBoundingClientRect(),
  );
  const left = Math.min(rect.left, ...others.map((item) => item.left));
  const top = Math.min(rect.top, ...others.map((item) => item.top));
  const right = Math.max(rect.right, ...others.map((item) => item.right));
  const bottom = Math.max(rect.bottom, ...others.map((item) => item.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}
