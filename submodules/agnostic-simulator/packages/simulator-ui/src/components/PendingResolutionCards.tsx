import type { CardStageTravel } from "./use-card-stage-travel";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { ResolvingEntityStage, type ResolvingEntityStageProps } from "./ResolvingEntityStage";
import styles from "./PendingResolutionCards.module.css";

export const RESOLUTION_EXIT_MS = 240;

/** The game supplies authorized entities and resolution order; this component owns display lifetime. */
export interface PendingResolutionCard {
  readonly entity: SimulatorEntity;
  readonly anchorId: string;
  readonly label: string;
  /** Identify the source by name and status, even when it is the only staged card. */
  readonly showSourceCaption?: boolean;
  /** A local preview that should disappear without retiring when replaced. */
  readonly ephemeral?: boolean;
  /** The game maps the source controller relative to the viewer. */
  readonly side?: "left" | "right";
  readonly ownerLabel?: string;
  readonly ownerTone?: "local" | "opponent";
  /** Distinguishes multiple pending abilities from one physical card. */
  readonly instanceKey?: string;
}

export interface PendingResolutionCardsProps {
  readonly current: PendingResolutionCard | null;
  readonly entityRenderer?: ResolvingEntityStageProps["entityRenderer"];
  /** Enable the floating stack. Waiting cards are supplied in resolution order. */
  readonly queued?: readonly PendingResolutionCard[];
  readonly previewAnchor?: string;
  readonly onPreviewAnchor?: (anchor: string | undefined) => void;
  /** Retain the last public spell until its presentation effects have settled. */
  readonly effectsPending?: boolean;
  readonly travel?: CardStageTravel;
  readonly movable?: boolean;
  readonly onInspect?: (entity: SimulatorEntity) => void;
  /** Keep plan-referenced anchors available for incoming and outgoing card flights. */
  readonly retained?: readonly PendingResolutionCard[];
  readonly host?: HTMLElement | null;
  readonly elevated?: boolean;
  readonly showLabel?: boolean;
  readonly className?: string;
  readonly ghostClassName?: string;
  readonly entityClassName?: string;
  readonly labelClassName?: string;
  readonly testId?: string;
}

export function PendingResolutionCards({
  current,
  entityRenderer,
  queued,
  previewAnchor,
  onPreviewAnchor,
  effectsPending = false,
  travel,
  movable = false,
  onInspect,
  retained = [],
  host,
  elevated = false,
  showLabel,
  className,
  ghostClassName,
  entityClassName,
  labelClassName,
  testId = "pending-resolution-card",
}: PendingResolutionCardsProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [expanded, setExpanded] = useState(false);
  const stacked = !!queued;
  const previous = useRef<PendingResolutionCard | null>(null);
  const [retiring, setRetiring] = useState<PendingResolutionCard | null>(null);
  const [exit, setExit] = useState<PendingResolutionCard | null>(null);
  useLayoutEffect(() => {
    if (current) {
      const last = previous.current;
      previous.current = current;
      setExit(null);
      if (
        stacked &&
        last &&
        last.anchorId !== current.anchorId &&
        (last.instanceKey ?? last.entity.id) !== (current.instanceKey ?? current.entity.id) &&
        !queued.some((card) => card.anchorId === last.anchorId) &&
        !last.ephemeral
      )
        setRetiring(last);
      return;
    }
    setRetiring(null);
    if (effectsPending && previous.current) {
      setExit(previous.current);
      return;
    }
    setExpanded(false);
    const last = previous.current;
    previous.current = null;
    if (!last || !elevated) {
      setExit(null);
      setOffset({ x: 0, y: 0 });
      return;
    }
    setExit(last);
    const timer = window.setTimeout(() => {
      setExit(null);
      setOffset({ x: 0, y: 0 });
    }, RESOLUTION_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [current, elevated, effectsPending, queued, stacked]);

  useLayoutEffect(() => {
    if (!retiring) return;
    const timer = window.setTimeout(() => setRetiring(null), RESOLUTION_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [retiring]);

  const visible = current ?? exit;
  const seen = new Set(visible ? [visible.anchorId] : []);
  const ghosts = retained.filter((card) => {
    if (seen.has(card.anchorId)) return false;
    seen.add(card.anchorId);
    return true;
  });
  const visibleQueue = current ? (queued ?? []).slice(0, 2) : [];
  const extra = current ? (queued ?? []).slice(2) : [];
  const count = visibleQueue.length + extra.length + 1;
  const countLabel = (
    <>
      <svg aria-hidden="true" width="17" height="16" viewBox="0 0 20 18" fill="none">
        <path
          d="M6 3H4L1.5 14l2 .5M10 3H8L5.5 14.5l2 .5"
          stroke="currentColor"
          strokeLinejoin="round"
        />
        <rect
          x="12"
          y="2"
          width="6.5"
          height="13"
          rx="1"
          transform="rotate(16 12 2)"
          stroke="currentColor"
        />
      </svg>
      <span>{count} pending</span>
    </>
  );
  const stage = (card: PendingResolutionCard, ghost: boolean, depth = 0, leaving = false) => (
    <ResolvingEntityStage
      key={card.instanceKey ?? card.entity.id}
      entity={card.entity}
      entityRenderer={entityRenderer}
      travel={ghost || depth ? undefined : travel}
      movable={movable && !ghost && !leaving && depth === 0}
      anchorId={card.anchorId}
      label={card.label}
      side={card.side}
      active={!ghost}
      onInspect={onInspect}
      elevated={elevated}
      exiting={leaving || (!ghost && !current && !effectsPending)}
      showLabel={showLabel}
      className={[className, ghost && ghostClassName, stacked && styles[card.ownerTone ?? "local"]]
        .filter(Boolean)
        .join(" ")}
      entityClassName={entityClassName}
      labelClassName={labelClassName}
      testId={
        leaving
          ? `${testId}-leaving`
          : ghost
            ? `${testId}-ghost`
            : depth
              ? `${testId}-queued`
              : testId
      }
      stack={
        stacked && !ghost
          ? {
              depth,
              ownerLabel: count > 1 ? card.ownerLabel : undefined,
              previewed: previewAnchor === card.anchorId,
              onPreview: (active) => onPreviewAnchor?.(active ? card.anchorId : undefined),
              offset,
              onMove: setOffset,
              chrome:
                (count > 1 || card.showSourceCaption) && !depth && !leaving ? (
                  <span
                    className={styles.status}
                    data-stack-status
                    data-source-caption={card.showSourceCaption || undefined}
                  >
                    <svg aria-hidden="true" width="12" height="14" viewBox="0 0 12 14" fill="none">
                      <path
                        d="M2 1.5h8M2 12.5h8M3 2c0 2.4 1.2 3.6 3 5-1.8 1.4-3 2.6-3 5m6-10c0 2.4-1.2 3.6-3 5 1.8 1.4 3 2.6 3 5"
                        stroke="currentColor"
                        strokeLinecap="round"
                      />
                    </svg>
                    {card.showSourceCaption ? (
                      <span>
                        <strong>{card.entity.title}</strong>
                        {card.label}
                      </span>
                    ) : (
                      card.label
                    )}
                  </span>
                ) : undefined,
            }
          : undefined
      }
    />
  );
  const cards = [
    ...(visible ? [stage(visible, false)] : []),
    ...visibleQueue.map((card, index) => stage(card, false, index + 1)),
    ...ghosts.map((card) => stage(card, true)),
    ...(retiring &&
    retiring.anchorId !== current?.anchorId &&
    !visibleQueue.some((card) => card.anchorId === retiring.anchorId)
      ? [stage(retiring, false, 0, true)]
      : []),
  ];
  const content = stacked ? (
    <div
      className={styles.stack}
      data-resolution-stack
      role={count > 1 ? "group" : undefined}
      aria-label={count > 1 ? "Effect chain, next to resolve first" : undefined}
      style={
        {
          translate: `${offset.x}px ${offset.y}px`,
          "--visible-depth": visibleQueue.length,
        } as CSSProperties
      }
    >
      {count > 1 && (
        <div className={styles.count} data-stack-count>
          {extra.length ? (
            <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {countLabel} <span aria-hidden="true">· +{extra.length}</span>
            </button>
          ) : (
            <span>{countLabel}</span>
          )}
          {expanded && extra.length > 0 && (
            <ol className={styles.extra} start={4}>
              {extra.map((card) => (
                <li key={card.anchorId}>
                  <button type="button" onClick={() => onInspect?.(card.entity)}>
                    {card.entity.title} <small>{card.ownerLabel}</small>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {cards}
    </div>
  ) : (
    <>{cards}</>
  );
  return host ? createPortal(content, host) : content;
}
