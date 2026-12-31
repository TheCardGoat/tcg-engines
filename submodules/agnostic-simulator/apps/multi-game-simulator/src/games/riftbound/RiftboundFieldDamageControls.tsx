import { IconBook, IconCheck, IconRefresh, IconSwords } from "@tabler/icons-react";
import { useLayoutEffect, useRef } from "react";
import { m } from "../../i18n/messages";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { dockClashLine } from "./clash-line-layout";
import "./riftbound-field-damage-controls.css";

type Controls = NonNullable<RiftboundBoardInteraction["damageBoardControls"]>;
type Combat = NonNullable<RiftboundBoardInteraction["combat"]>;

export function RiftboundClashLine({
  combat,
  viewerId,
  controls,
  anchors,
}: {
  combat: Combat;
  viewerId: string;
  controls?: Controls;
  anchors: Readonly<Record<string, { top: number; left: number }>>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const action = controls?.zone === combat.zone ? controls : undefined;
  useLayoutEffect(() => {
    const layer = ref.current;
    const arena = layer?.closest<HTMLElement>(".riftbound-arena");
    if (!layer || !arena) return;
    const field = layer.parentElement!;
    const tabletop = arena.closest(".riftbound-tabletop") ?? arena;
    const layout = () => {
      const drawer = tabletop.querySelector<HTMLElement>("[data-damage-drawer]");
      if (drawer && arena.dataset.fieldCount === "2") {
        const board = tabletop.getBoundingClientRect();
        const cards = Array.from(
          arena.querySelectorAll(".riftbound-card-drop-target:has(.riftbound-outcome-label)"),
          (node) => node.getBoundingClientRect(),
        );
        if (cards.length) {
          // An occupied battlefield can grow past the midpoint. Dock beside the actual units
          // when possible, and leave their row exposed above or below a short, scrollable tray.
          const room =
            field.dataset.side === "right"
              ? Math.min(...cards.map((card) => card.left)) - board.left
              : board.right - Math.max(...cards.map((card) => card.right));
          drawer.style.setProperty("--damage-side-room", `${room}px`);
          drawer.toggleAttribute("data-dock-by-row", room < 245);
          drawer.style.setProperty(
            "--damage-above-row",
            `${Math.min(...cards.map((card) => card.top)) - board.top}px`,
          );
          drawer.style.setProperty(
            "--damage-below-row",
            `${board.bottom - Math.max(...cards.map((card) => card.bottom))}px`,
          );
        }
      }
      dockClashLine(layer, arena);
    };
    layout();
    const frame = requestAnimationFrame(layout);
    const observer = new ResizeObserver(layout);
    observer.observe(arena);
    observer.observe(field);
    // The projected card contacts and their ranks can finish sizing after the first board layout.
    for (const node of arena.querySelectorAll(
      ".riftbound-arena-card-target, .riftbound-outcome-label, .riftbound-outcome-status, [data-damage-rank-handle]",
    )) {
      observer.observe(node);
    }
    // The drawer is portaled beside the arena. It may mount after the field and move between
    // docks without changing dimensions. Watch just its own dock and position transitions.
    const drawer = tabletop.querySelector(".riftbound-combat-decision");
    const dock = drawer?.querySelector("[data-dock]");
    const dockObserver = new MutationObserver(layout);
    const divider = arena.querySelector(
      ".riftbound-landscape-frame[data-combat-active] .riftbound-field-row-divider",
    );
    if (divider) dockObserver.observe(divider, { attributes: true, attributeFilter: ["style"] });
    for (const control of layer.querySelectorAll(
      ".riftbound-field-damage-confirm, .riftbound-clash-tools, .riftbound-combat-potential",
    ))
      observer.observe(control);
    if (drawer) observer.observe(drawer);
    if (dock) {
      observer.observe(dock);
      dockObserver.observe(dock, { attributes: true, attributeFilter: ["data-dock"] });
    }
    return () => {
      dockObserver.disconnect();
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [anchors, combat.zone, !!action, !!action?.toggleDetails, action?.detailsOpen]);

  const description = `Combat damage before pending effects. Opponent ${combat.theirs}, you ${combat.yours}.`;
  return (
    <div ref={ref} className="riftbound-clash">
      <span className="riftbound-clash-line" aria-hidden="true" />
      {combat.yours !== undefined && combat.theirs !== undefined && (
        <span
          className="riftbound-combat-potential"
          role="img"
          aria-label={description}
          title={description}
        >
          <b data-owner="opponent" data-combat-side={viewerId === "p1" ? "p2" : "p1"}>
            {combat.theirs}
          </b>
          <IconSwords stroke={2} aria-hidden="true" />
          <b data-owner="you" data-combat-side={viewerId}>
            {combat.yours}
          </b>
        </span>
      )}
      {action && <RiftboundFieldDamageControls controls={action} />}
    </div>
  );
}

export function RiftboundFieldDamageControls({ controls }: { controls: Controls }) {
  return (
    <div
      className="riftbound-field-damage-controls"
      role="toolbar"
      aria-label={m.combat_damage_controls()}
    >
      {controls.toggleDetails && (
        <div className="riftbound-clash-tools">
          <button
            type="button"
            className="riftbound-field-damage-reset"
            aria-label={m.reset_suggestion()}
            title={m.reset_suggestion()}
            disabled={!controls.changed || controls.editingDisabled}
            onClick={controls.reset}
          >
            <IconRefresh size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="riftbound-field-damage-details"
            aria-label={m.damage_details()}
            title={m.damage_details()}
            aria-expanded={controls.detailsOpen}
            ref={controls.detailsButtonRef}
            onClick={controls.toggleDetails}
          >
            <IconBook size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <button
        type="button"
        className="riftbound-field-damage-confirm"
        aria-label={controls.confirmationLabel}
        title={controls.confirmationHint}
        aria-description={controls.confirmationHint}
        disabled={controls.disabled}
        onClick={controls.confirm}
      >
        <span>
          {controls.confirmationLabel === m.assign_damage()
            ? m.rb_assign()
            : controls.confirmationLabel}
        </span>
        <IconCheck stroke={2.4} aria-hidden="true" />
      </button>
    </div>
  );
}
