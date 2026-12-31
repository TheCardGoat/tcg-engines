import { m } from "../../i18n/messages";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./decision-layout.css";

/** The board keeps the same space while decisions change inside their own scroll area.
 * The decision rail can be collapsed to give the board the full width. */
export function RiftboundDecisionLayout({
  board,
  children,
  suspended = false,
  setupOnly = false,
}: {
  board: ReactNode;
  suspended?: boolean;
  setupOnly?: boolean;
  children: ReactNode;
}) {
  const rail = useRef<HTMLElement>(null);
  const [collapsed, setCollapsed] = useState(setupOnly);
  const panelLabel = setupOnly ? m.scene_setup() : m.game_decisions();
  const toggleLabel = `${collapsed ? m.show() : m.hide()} ${setupOnly ? "scene setup" : "decisions"}`;
  useLayoutEffect(() => {
    if (!suspended && rail.current) rail.current.scrollTop = 0;
  }, [suspended]);
  return (
    <div
      className={collapsed ? "riftbound-decision-layout is-collapsed" : "riftbound-decision-layout"}
    >
      <div className="riftbound-decision-board">{board}</div>
      <aside
        ref={rail}
        className="riftbound-decision-rail"
        aria-label={panelLabel}
        aria-hidden={suspended || collapsed || undefined}
        inert={suspended || collapsed || undefined}
      >
        {children}
      </aside>
      <button
        type="button"
        className="riftbound-decision-collapse"
        aria-label={toggleLabel}
        aria-expanded={!collapsed}
        title={toggleLabel}
        onClick={() => setCollapsed((value) => !value)}
      >
        {collapsed ? (
          <ChevronLeft size={16} aria-hidden="true" />
        ) : (
          <ChevronRight size={16} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
