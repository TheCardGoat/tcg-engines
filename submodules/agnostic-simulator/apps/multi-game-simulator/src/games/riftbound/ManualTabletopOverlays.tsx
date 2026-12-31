import { useLayoutEffect, useState, type RefObject } from "react";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
/** Measure on table changes/resize only. SVG and CSS animate without per-frame React updates. */
export function ManualTabletopOverlays({
  state,
  rootRef,
  width,
  height,
  arrows,
  layoutVersion,
}: {
  state: RiftboundClientMatchStateV1;
  rootRef: RefObject<HTMLDivElement | null>;
  width: number;
  height: number;
  arrows?: { id: string; source: string; target: string; actorId: string }[];
  layoutVersion?: unknown;
}) {
  const [paths, setPaths] = useState<{ id: string; d: string; color: string }[]>([]);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !width || !height) return;
    const origin = root.getBoundingClientRect();
    const point = (id: string) => {
      const node =
        root.querySelector<HTMLElement>(`[data-riftbound-source="${CSS.escape(id)}"]`) ??
        root.querySelector<HTMLElement>(
          `[data-riftbound-card="${CSS.escape(id)}"], [data-riftbound-source="${CSS.escape(id)}"]`,
        ) ??
        root.querySelector<HTMLElement>(`[data-zone="${CSS.escape(id)}"]`);
      if (!node) return null;
      const b = node.getBoundingClientRect();
      return { x: b.left - origin.left + b.width / 2, y: b.top - origin.top + b.height / 2 };
    };
    setPaths(
      (arrows ?? state.manual?.arrows ?? []).flatMap((a) => {
        const from = point(a.source),
          to = point(a.target);
        if (!from || !to) return [];
        const lift = Math.min(80, Math.abs(to.x - from.x) * 0.2 + 25);
        return [
          {
            id: a.id,
            color: ["#73d8ff", "#ffbe7a", "#c7a1ff", "#9ae9b3"][
              state.players.indexOf(a.actorId) % 4
            ]!,
            d: `M${from.x},${from.y} C${from.x},${from.y - lift} ${to.x},${to.y - lift} ${to.x},${to.y}`,
          },
        ];
      }),
    );
  }, [state, rootRef, width, height, arrows, layoutVersion]);
  return (
    <div className="riftbound-manual-overlays">
      <svg width="100%" height="100%" aria-label="Declared target arrows">
        <defs>
          <marker
            id="riftbound-arrow-tip"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="context-stroke" />
          </marker>
        </defs>
        {paths.map((p) => (
          <path
            key={p.id}
            d={p.d}
            stroke={p.color}
            strokeWidth="3"
            fill="none"
            markerEnd="url(#riftbound-arrow-tip)"
            opacity=".88"
          />
        ))}
      </svg>
      {(state.manual?.signals ?? [])
        .filter((s) => s.expiresAt > Date.now())
        .map((s) => (
          <span
            key={s.id}
            className={`riftbound-table-signal is-${s.kind}`}
            style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
            role="status"
            aria-label={`${s.actorId}: ${s.kind === "emote" ? s.label : "ping"}`}
          >
            {s.kind === "emote" ? s.label : ""}
          </span>
        ))}
    </div>
  );
}
