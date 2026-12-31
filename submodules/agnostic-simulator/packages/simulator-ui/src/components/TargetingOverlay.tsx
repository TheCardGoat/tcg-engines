import { useEffect, useRef, useState } from "react";

import type { SimulatorTargetingIntent } from "@tcg/simulator-contract";

import { TargetingArrow, type TargetingArrowVariant } from "./TargetingArrow";
import { TargetingPreviewBadge } from "./TargetingPreviewBadge";
import { TargetingSpotlight } from "./TargetingSpotlight";

interface TargetingLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  preview?: { damage?: number; banish?: boolean; label?: string };
}

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TargetingOverlayProps {
  targetingIntents: SimulatorTargetingIntent[];
  containerSelector?: string;
  entitySelector?: (entityId: string) => string;
  zoneSelector?: (zoneId: string) => string;
  showSpotlight?: boolean;
  arrowColor?: string;
  className?: string;
  /** Portalled sources may connect to authorized board anchors outside their plane. */
  globalAnchors?: boolean;
  anchorEdges?: boolean;
  /** Follow animated and draggable anchors even when their sizes are unchanged. */
  trackAnchors?: boolean;
  animated?: boolean;
  variant?: TargetingArrowVariant;
}

function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
  return value.replace(/["\\\n\r\f]/g, (ch) => `\\${ch}`);
}

const DEFAULT_ENTITY_SELECTOR = (entityId: string) => `[data-entity-id="${cssEscape(entityId)}"]`;
const DEFAULT_ZONE_SELECTOR = (zoneId: string) => `[data-zone-id="${cssEscape(zoneId)}"]`;

export function TargetingOverlay({
  targetingIntents,
  containerSelector = ".board-mat",
  entitySelector = DEFAULT_ENTITY_SELECTOR,
  zoneSelector = DEFAULT_ZONE_SELECTOR,
  showSpotlight = true,
  arrowColor,
  className,
  globalAnchors = false,
  anchorEdges = false,
  trackAnchors = false,
  animated = true,
  variant = "candidate",
}: TargetingOverlayProps) {
  const [lines, setLines] = useState<TargetingLine[]>([]);
  const [containerRect, setContainerRect] = useState<DOMRect | null>(null);
  const rafRef = useRef<number | undefined>(undefined);

  const getEntityRect = (
    container: Element,
    entityId: string,
    rect: DOMRect | null,
  ): Rect | null => {
    const el =
      container.querySelector(entitySelector(entityId)) ??
      (globalAnchors ? document.querySelector(entitySelector(entityId)) : null);
    if (!el || !rect) return null;
    const r = el.getBoundingClientRect();
    return {
      left: r.left - rect.left + r.width / 2,
      top: r.top - rect.top + r.height / 2,
      width: r.width,
      height: r.height,
    };
  };

  const updateLines = () => {
    const container = document.querySelector(containerSelector);
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    setContainerRect((previous) =>
      previous?.width === cRect.width && previous.height === cRect.height ? previous : cRect,
    );

    const newLines: TargetingLine[] = [];
    for (const intent of targetingIntents) {
      const sourceCenter = getEntityRect(container, intent.sourceEntityId, cRect);
      if (!sourceCenter) continue;

      for (const targetId of intent.targetEntityIds) {
        const targetCenter = getEntityRect(container, targetId, cRect);
        if (!targetCenter) continue;
        newLines.push({
          id: `${intent.id}-${targetId}`,
          ...targetingEndpoints(sourceCenter, targetCenter, anchorEdges),
          preview: intent.preview,
        });
      }

      for (const zoneId of intent.targetZoneIds) {
        const zoneEl = container.querySelector(zoneSelector(zoneId));
        if (!zoneEl || !cRect) continue;
        const zRect = zoneEl.getBoundingClientRect();
        newLines.push({
          id: `${intent.id}-zone-${zoneId}`,
          x1: sourceCenter.left,
          y1: sourceCenter.top,
          x2: zRect.left - cRect.left + zRect.width / 2,
          y2: zRect.top - cRect.top + zRect.height / 2,
          preview: intent.preview,
        });
      }
    }
    setLines((previous) =>
      trackAnchors &&
      previous.length === newLines.length &&
      previous.every((line, index) => {
        const next = newLines[index]!;
        return (
          line.id === next.id &&
          line.x1 === next.x1 &&
          line.y1 === next.y1 &&
          line.x2 === next.x2 &&
          line.y2 === next.y2 &&
          line.preview === next.preview
        );
      })
        ? previous
        : newLines,
    );
  };

  useEffect(() => {
    if (trackAnchors && targetingIntents.length) {
      const track = () => {
        updateLines();
        rafRef.current = requestAnimationFrame(track);
      };
      track();
      return () => {
        if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current);
      };
    }
    const schedule = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(updateLines);
    };

    schedule();
    const resizeObserver = new ResizeObserver(schedule);
    const boardEl = document.querySelector(containerSelector);
    if (boardEl) resizeObserver.observe(boardEl);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    // Anchors can mount after a portal or canvas initializes. Ignore our own geometry updates.
    const mutations = new MutationObserver((records) => {
      if (
        records.some(
          (record) =>
            !(record.target instanceof Element && record.target.closest(".targeting-overlay")),
        )
      )
        schedule();
    });
    if (boardEl)
      mutations.observe(globalAnchors ? document.body : boardEl, {
        childList: true,
        subtree: true,
      });

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
      mutations.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [
    targetingIntents,
    containerSelector,
    entitySelector,
    zoneSelector,
    globalAnchors,
    anchorEdges,
    trackAnchors,
  ]);

  if (!lines.length || !containerRect) return null;

  const containerW = containerRect.width;
  const containerH = containerRect.height;
  const spotlightSource = lines[0]
    ? { x: lines[0].x1, y: lines[0].y1 }
    : { x: containerW / 2, y: containerH / 2 };
  const spotlightTarget = lines[0]
    ? { x: lines[0].x2, y: lines[0].y2 }
    : { x: containerW / 2, y: containerH / 2 };

  return (
    <div
      className={`targeting-overlay pointer-events-none absolute inset-0${className ? ` ${className}` : " z-20"}`}
      aria-hidden="true"
    >
      {showSpotlight ? (
        <TargetingSpotlight
          sourceX={spotlightSource.x}
          sourceY={spotlightSource.y}
          targetX={spotlightTarget.x}
          targetY={spotlightTarget.y}
          width={containerW}
          height={containerH}
        />
      ) : null}
      <svg
        className="targeting-overlay-svg absolute inset-0"
        width={containerW}
        height={containerH}
        viewBox={`0 0 ${containerW} ${containerH}`}
      >
        {lines.map((line) => (
          <TargetingArrow
            key={line.id}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            curved
            animated={animated}
            variant={variant}
            color={arrowColor}
          />
        ))}
      </svg>
      {lines.map((line) =>
        line.preview ? (
          <TargetingPreviewBadge
            key={`${line.id}-badge`}
            x={line.x2}
            y={line.y2}
            damage={line.preview.damage}
            banish={line.preview.banish}
            label={line.preview.label}
          />
        ) : null,
      )}
    </div>
  );
}

function targetingEndpoints(source: Rect, target: Rect, edges: boolean) {
  const point = (from: Rect, to: Rect) => {
    const dx = to.left - from.left,
      dy = to.top - from.top;
    const fraction =
      edges && (dx || dy)
        ? Math.min(Math.abs((from.width / 2 + 3) / dx), Math.abs((from.height / 2 + 3) / dy), 0.45)
        : 0;
    return { x: from.left + dx * fraction, y: from.top + dy * fraction };
  };
  const a = point(source, target),
    b = point(target, source);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
}
