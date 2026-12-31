import { useEffect, useRef } from "react";
import { PointerDraggable, type PointerDraggableProps } from "@tcg/simulator-ui";

/** Keep the artwork mounted when drag permission changes; inspection stays available. */
export function RiftboundCardTarget({
  inspectable,
  onInspectHold,
  id,
  disabled = false,
  transformBehavior,
  children,
  ...attributes
}: PointerDraggableProps & { inspectable: boolean; onInspectHold?: () => void }) {
  const hold = useRef<{ pointer: number; x: number; y: number; timer: number } | undefined>(
    undefined,
  );
  const suppressClick = useRef(false);
  const enabled = inspectable && !!onInspectHold;
  function clearHold() {
    window.clearTimeout(hold.current?.timer);
    hold.current = undefined;
  }
  useEffect(() => clearHold, [id, enabled]);
  return (
    <PointerDraggable
      {...attributes}
      onPointerDownCapture={(event) => {
        attributes.onPointerDownCapture?.(event);
        clearHold();
        // A second contact is a multi-touch gesture, never a damage choice.
        suppressClick.current = enabled && event.pointerType === "touch" && !event.isPrimary;
        if (
          !enabled ||
          suppressClick.current ||
          event.defaultPrevented ||
          event.pointerType !== "touch"
        )
          return;
        hold.current = {
          pointer: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          timer: window.setTimeout(() => {
            suppressClick.current = true;
            hold.current = undefined;
            onInspectHold?.();
          }, 450),
        };
      }}
      onPointerMoveCapture={(event) => {
        const pending = hold.current;
        if (
          pending &&
          pending.pointer === event.pointerId &&
          Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 10
        ) {
          suppressClick.current = true;
          clearHold();
        }
        attributes.onPointerMoveCapture?.(event);
      }}
      onPointerUpCapture={(event) => {
        if (hold.current?.pointer === event.pointerId) clearHold();
        attributes.onPointerUpCapture?.(event);
      }}
      onPointerCancelCapture={(event) => {
        if (hold.current?.pointer === event.pointerId) {
          suppressClick.current = true;
          clearHold();
        }
        attributes.onPointerCancelCapture?.(event);
      }}
      onPointerLeave={(event) => {
        if (hold.current?.pointer === event.pointerId) clearHold();
        attributes.onPointerLeave?.(event);
      }}
      onClickCapture={(event) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        } else attributes.onClickCapture?.(event);
      }}
      {...(disabled
        ? {
            tabIndex: inspectable ? 0 : -1,
            "aria-disabled": !inspectable,
            "aria-roledescription": undefined,
            "aria-describedby": undefined,
          }
        : {})}
      data-riftbound-card={
        id.startsWith("card:") || id.startsWith("peek:") ? id.slice(5) : undefined
      }
      id={id}
      disabled={disabled}
      transformBehavior={transformBehavior}
    >
      {children}
    </PointerDraggable>
  );
}
