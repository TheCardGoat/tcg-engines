import { Popover } from "@mantine/core";
import { IconGripVertical } from "@tabler/icons-react";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import "./riftbound-damage-rank.css";

type RankGesture = { pointer: number; x: number; y: number; dragging: boolean };
const offsets: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

export function RiftboundDamageRank({
  id,
  label,
  positions,
  pickState,
  disabled,
  moveToPosition,
}: {
  id: string;
  label: string;
  positions: ReadonlyMap<string, number>;
  pickState?: "pending" | "picked" | "auto";
  disabled: boolean;
  moveToPosition: (id: string, position: number) => void;
}) {
  const position = positions.get(id)!;
  const pending = pickState === "pending";
  const rankLabel = pending
    ? "unassigned"
    : `position ${position} of ${positions.size}${pickState === "auto" ? ", assigned automatically" : ""}`;
  const menuId = useId();
  const [opened, setOpened] = useState(false);
  const [dragging, setDragging] = useState(false);
  const handle = useRef<HTMLButtonElement>(null);
  const gesture = useRef<RankGesture | null>(null);
  const hovered = useRef<HTMLElement | null>(null);
  const suppressClick = useRef(false);
  function highlight(target: HTMLElement | null) {
    if (hovered.current === target) return;
    hovered.current?.removeAttribute("data-rank-drop");
    hovered.current = target;
    target?.setAttribute("data-rank-drop", "true");
  }
  useEffect(() => {
    if (disabled) {
      setOpened(false);
      setDragging(false);
    }
    return () => {
      gesture.current = null;
      highlight(null);
    };
  }, [id, disabled]);

  function dropTarget(event: PointerEvent<HTMLButtonElement>) {
    const source = event.currentTarget.closest<HTMLElement>("[data-damage-order-unit]");
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-damage-order-unit]");
    if (
      !source ||
      !target ||
      source === target ||
      source.dataset.damageOrderField !== target.dataset.damageOrderField ||
      source.closest(".riftbound-arena-targets") !== target.closest(".riftbound-arena-targets") ||
      !positions.has(target.dataset.damageOrderUnit!)
    )
      return null;
    return target;
  }
  function track(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current;
    if (!active || active.pointer !== event.pointerId || disabled) return;
    if (!active.dragging && Math.hypot(event.clientX - active.x, event.clientY - active.y) < 6)
      return;
    active.dragging = true;
    setOpened(false);
    setDragging(true);
    highlight(dropTarget(event));
  }
  function finish() {
    gesture.current = null;
    highlight(null);
    setDragging(false);
  }
  function move(next: number) {
    if (!disabled && next !== position && next >= 1 && next <= positions.size)
      moveToPosition(id, next);
  }
  return (
    <Popover
      opened={opened && !disabled}
      onChange={setOpened}
      position="top"
      offset={4}
      withinPortal
      withRoles={false}
      trapFocus
      returnFocus
      transitionProps={{ duration: 0 }}
      zIndex={500}
    >
      <Popover.Target>
        <button
          ref={handle}
          type="button"
          className="riftbound-damage-rank"
          disabled={disabled}
          data-damage-rank-handle={id}
          data-rank-active={(!pending && position === 1) || undefined}
          data-damage-pick={pickState}
          data-rank-dragging={dragging || undefined}
          aria-label={`Change damage position for ${label}, ${rankLabel}`}
          aria-description="Choose a position, drag onto another unit, or use the arrow keys."
          aria-expanded={opened && !disabled}
          aria-controls={opened ? menuId : undefined}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
          title="Change damage position"
          onPointerDown={(event) => {
            event.stopPropagation();
            if (disabled || event.button !== 0 || !event.isPrimary) return;
            suppressClick.current = false;
            gesture.current = {
              pointer: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              dragging: false,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={track}
          onPointerUp={(event) => {
            if (gesture.current?.pointer !== event.pointerId) return;
            track(event);
            if (gesture.current?.dragging) {
              suppressClick.current = true;
              const target = hovered.current?.dataset.damageOrderUnit;
              if (target) move(positions.get(target)!);
            }
            finish();
          }}
          onPointerCancel={() => {
            suppressClick.current = true;
            finish();
          }}
          onLostPointerCapture={() => {
            if (gesture.current) {
              suppressClick.current = true;
              finish();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && (opened || gesture.current)) {
              event.preventDefault();
              event.stopPropagation();
              suppressClick.current = !!gesture.current;
              finish();
              setOpened(false);
              return;
            }
            const delta = offsets[event.key];
            if (!delta) return;
            event.preventDefault();
            event.stopPropagation();
            move(position + delta);
          }}
          onClick={(event) => {
            event.stopPropagation();
            if (!suppressClick.current || event.detail === 0) setOpened((open) => !open);
            suppressClick.current = false;
          }}
        >
          <span className="riftbound-rank-tab" aria-hidden="true">
            <IconGripVertical size={14} stroke={2.5} />
            {pending ? (
              <>
                <span className="riftbound-rank-unassigned">–</span>
                <span className="riftbound-rank-projection">#{position}</span>
              </>
            ) : (
              `#${position}`
            )}
          </span>
        </button>
      </Popover.Target>
      <Popover.Dropdown
        id={menuId}
        className="riftbound-damage-positions"
        role="group"
        aria-label={`Damage position for ${label}`}
      >
        {Array.from({ length: positions.size }, (_, index) => index + 1).map((next) => (
          <button
            type="button"
            key={next}
            disabled={disabled}
            data-autofocus={next === position || undefined}
            data-provisional={(pending && next === position) || undefined}
            aria-pressed={!pending && next === position}
            aria-description={pending && next === position ? "Current preview position" : undefined}
            aria-label={`Move to position ${next}`}
            onClick={(event) => {
              event.stopPropagation();
              if (!disabled) moveToPosition(id, next);
              setOpened(false);
              handle.current?.focus();
            }}
          >
            {next}
          </button>
        ))}
      </Popover.Dropdown>
    </Popover>
  );
}
