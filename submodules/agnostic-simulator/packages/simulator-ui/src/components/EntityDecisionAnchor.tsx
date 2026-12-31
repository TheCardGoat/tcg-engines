import "../styles/decision-controls.css";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { autoUpdate, computePosition, offset, shift, type Placement } from "@floating-ui/dom";

/** Offers a second hit target at the visible entity while keeping the main picker usable. */
export function EntityDecisionAnchor({
  selector,
  avoidSelector,
  children,
  label,
}: {
  selector: string;
  avoidSelector?: string;
  children: ReactNode;
  label: string;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const node = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sync = () => setAnchor(document.querySelector<HTMLElement>(selector));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [selector]);
  useLayoutEffect(() => {
    const el = node.current;
    if (!anchor || !el) return;
    let revision = 0;
    const update = async () => {
      const current = ++revision;
      const bounds = el.getBoundingClientRect();
      const obstacles = avoidSelector
        ? [...document.querySelectorAll(avoidSelector)].map((panel) =>
            panel.getBoundingClientRect(),
          )
        : [];
      const placements: Placement[] = ["bottom", "top", "left", "right"];
      for (const placement of placements) {
        const { x, y } = await computePosition(anchor, el, {
          strategy: "fixed",
          placement,
          middleware: [offset(4), shift({ padding: 4 })],
        });
        if (current !== revision) return;
        if (
          x < 0 ||
          y < 0 ||
          x + bounds.width > innerWidth ||
          y + bounds.height > innerHeight ||
          obstacles.some(
            (r) =>
              x < r.right && x + bounds.width > r.left && y < r.bottom && y + bounds.height > r.top,
          )
        )
          continue;
        el.style.left = x + "px";
        el.style.top = y + "px";
        el.style.visibility = anchor.getClientRects().length ? "visible" : "hidden";
        return;
      }
      el.style.visibility = "hidden";
    };
    const stop = autoUpdate(anchor, el, update, { animationFrame: true });
    const observer = new MutationObserver(update);
    if (avoidSelector) {
      for (const panel of document.querySelectorAll(avoidSelector))
        observer.observe(panel, {
          attributes: true,
          subtree: true,
          childList: true,
          attributeFilter: ["data-dock", "data-collapsed", "open"],
        });
    }
    return () => {
      ++revision;
      stop();
      observer.disconnect();
    };
  }, [anchor, avoidSelector]);
  return anchor
    ? createPortal(
        <div className="sim-decision-anchor" ref={node} role="group" aria-label={label}>
          {children}
        </div>,
        document.body,
      )
    : null;
}
