import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSimulatorViewportControls, useSimulatorViewportLayout } from "@tcg/simulator-ui";
import "./riftbound-manual-decision-panel.css";
import { useRiftboundNeedsLandscape } from "./use-riftbound-orientation";

/** A stable manual decision surface: no backdrop, scroll lock, or board reflow. */
export function RiftboundManualDecisionPanel({
  opened,
  onClose,
  title,
  subtitle,
  children,
  className = "",
  closeOnClickOutside = false,
}: {
  opened: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  closeOnClickOutside?: boolean;
}) {
  const needsLandscape = useRiftboundNeedsLandscape();
  const visible = opened && !needsLandscape;
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const insidePointerDown = useRef<Event | null>(null);
  const controls = useSimulatorViewportControls();
  const layout = useSimulatorViewportLayout();
  const drawerClosedForOpen = useRef(false);
  useEffect(() => {
    if (!visible || !closeOnClickOutside) return;
    const dismiss = (event: PointerEvent) => {
      // React capture also includes controls rendered through a child portal.
      if (insidePointerDown.current !== event) onClose();
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [visible, closeOnClickOutside, onClose]);
  useEffect(() => {
    if (!opened) return;
    const before = document.activeElement;
    return () => {
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, [opened]);
  useEffect(() => {
    if (visible) heading.current?.focus({ preventScroll: true });
  }, [visible]);
  useEffect(() => {
    if (!visible || layout === "desktop") {
      drawerClosedForOpen.current = false;
      return;
    }
    if (controls?.sidebarOpen && !drawerClosedForOpen.current) {
      drawerClosedForOpen.current = true;
      controls.closeSidebar();
    } else if (controls?.sidebarOpen) return;
    // The shared mobile drawer restores its trigger focus when it closes.
    // Focus the persistent decision panel after that handoff has completed.
    const frame = requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [visible, layout, controls?.sidebarOpen]);
  if (!visible || typeof document === "undefined") return null;
  return createPortal(
    <section
      ref={panel}
      role="region"
      aria-labelledby={headingId}
      className={`riftbound-manual-decision-panel ${className}`}
      onPointerDownCapture={(event) => {
        insidePointerDown.current = event.nativeEvent;
      }}
      data-placement={
        layout === "desktop" && controls?.sidebarOpen
          ? "sidebar"
          : layout === "desktop"
            ? "edge"
            : "bottom"
      }
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="riftbound-manual-decision-header">
        <div>
          {subtitle && <p>{subtitle}</p>}
          <h2 id={headingId} ref={heading} tabIndex={-1}>
            {title}
          </h2>
        </div>
        <button type="button" aria-label={`Close ${title}`} onClick={onClose}>
          ×
        </button>
      </header>
      <div className="riftbound-manual-decision-content">{children}</div>
    </section>,
    document.body,
  );
}
