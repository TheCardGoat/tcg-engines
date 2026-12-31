import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CARD_PRESENTATION_LAYERS } from "./CardPresentationPlane";
import { TargetingArrow } from "./TargetingArrow";
import type { CardStageRect } from "./use-card-stage-travel";
import "./pointer-aim.css";

/** The caller supplies only legal, viewer-visible targets. This component never submits actions. */
export function PointerAimOverlay({
  sourceSelector,
  targetSelectors,
  initialPoint,
}: {
  sourceSelector: string;
  targetSelectors: readonly string[];
  initialPoint?: Pick<CardStageRect, "left" | "top">;
}) {
  const [line, setLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    snapped: boolean;
  }>();
  useEffect(() => {
    let point = initialPoint ? { x: initialPoint.left, y: initialPoint.top } : undefined;
    let focused: Element | null = null;
    let frame: number | undefined;
    const settlingUntil = performance.now() + 340;
    const prior = document.documentElement.getAttribute("data-card-aiming");
    document.documentElement.setAttribute("data-card-aiming", "true");
    const draw = () => {
      frame = undefined;
      const source = document.querySelector(sourceSelector)?.getBoundingClientRect();
      if (performance.now() < settlingUntil) frame = requestAnimationFrame(draw);
      if (!source || !source.width || !point) return;
      const hits = focused ? [focused] : document.elementsFromPoint(point.x, point.y);
      const target = targetSelectors
        .map((selector) => document.querySelector(selector))
        .find((node) => node && hits.some((hit) => node === hit || node.contains(hit)));
      const rect = target?.getBoundingClientRect();
      setLine({
        x1: source.left + source.width / 2,
        y1: source.top + source.height / 2,
        x2: rect ? rect.left + rect.width / 2 : point.x,
        y2: rect ? rect.top + rect.height / 2 : point.y,
        snapped: !!rect,
      });
    };
    const schedule = () => {
      if (frame === undefined) frame = requestAnimationFrame(draw);
    };
    const move = (event: PointerEvent) => {
      if (
        event.buttons &&
        event.target instanceof Element &&
        event.target.closest("[data-resolution-drag-handle]")
      ) {
        setLine(undefined);
        return;
      }
      focused = null;
      point = { x: event.clientX, y: event.clientY };
      schedule();
    };
    const focus = (event: FocusEvent) => {
      focused = event.target instanceof Element ? event.target : null;
      const rect = focused?.getBoundingClientRect();
      if (rect) point = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      schedule();
    };
    schedule();
    window.addEventListener("pointermove", move);
    window.addEventListener("focusin", focus);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("focusin", focus);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      if (prior === null) document.documentElement.removeAttribute("data-card-aiming");
      else document.documentElement.setAttribute("data-card-aiming", prior);
    };
  }, [sourceSelector, targetSelectors, initialPoint]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <svg
      aria-hidden="true"
      data-testid="pointer-aim"
      data-snapped={line?.snapped || undefined}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: CARD_PRESENTATION_LAYERS.held,
      }}
    >
      {line && (
        <>
          <TargetingArrow
            {...line}
            variant="effect"
            color={line.snapped ? "#7ceacb" : "#e5c881"}
            animated={false}
          />
          <circle
            cx={line.x2}
            cy={line.y2}
            r={line.snapped ? 13 : 7}
            fill="none"
            stroke={line.snapped ? "#7ceacb" : "#e5c881"}
            strokeWidth={2}
          />
        </>
      )}
    </svg>,
    document.body,
  );
}
