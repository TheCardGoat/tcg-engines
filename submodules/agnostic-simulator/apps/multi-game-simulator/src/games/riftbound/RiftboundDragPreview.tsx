import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CARD_PRESENTATION_LAYERS, type DragMotion } from "@tcg/simulator-ui";

/** The shared drag session owns the visual through payment, return and flight handoff. */
export function RiftboundDragPreview({
  motion,
  children,
  reducedMotion = false,
}: {
  motion: DragMotion<string>;
  reducedMotion?: boolean;
  children: (id: string) => ReactNode;
}) {
  const session = useSyncExternalStore(motion.subscribe, motion.getSnapshot, motion.getSnapshot);
  const node = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let previousX = motion.getSnapshot()?.offset.x ?? 0;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const place = () => {
      const current = motion.getSnapshot();
      if (!node.current || !current) return;
      const delta = current.offset.x - previousX;
      previousX = current.offset.x;
      if (face.current) {
        const dragging = current.phase === "dragging" && !reducedMotion;
        face.current.style.transform = dragging
          ? `scale(1.04) rotate(${Math.max(-6, Math.min(6, delta * 0.25))}deg)`
          : "scale(1) rotate(0deg)";
        clearTimeout(settle);
        if (dragging)
          settle = setTimeout(() => {
            if (face.current) face.current.style.transform = "scale(1.04) rotate(0deg)";
          }, 100);
      }
      node.current.style.transform = `translate3d(${current.rect.left + current.offset.x}px, ${current.rect.top + current.offset.y}px, 0)`;
    };
    place();
    const unsubscribe = motion.subscribe(place);
    return () => {
      unsubscribe();
      clearTimeout(settle);
    };
  }, [motion, session, reducedMotion]);
  if (!session || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={node}
      data-riftbound-dragged-card={session.source}
      data-drag-phase={session.phase}
      aria-hidden="true"
      style={{
        position: "fixed",
        left: 0,
        top: 0,
        width: session.rect.width,
        height: session.rect.height,
        transform: `translate3d(${session.rect.left + session.offset.x}px, ${session.rect.top + session.offset.y}px, 0)`,
        pointerEvents: "none",
        zIndex: CARD_PRESENTATION_LAYERS.held,
        willChange: "transform",
        filter: "drop-shadow(0 10px 12px #0009)",
      }}
    >
      <div
        ref={face}
        style={{
          width: "100%",
          height: "100%",
          transition: reducedMotion ? "none" : "transform 120ms ease-out",
        }}
      >
        {children(session.source)}
      </div>
    </div>,
    document.body,
  );
}
