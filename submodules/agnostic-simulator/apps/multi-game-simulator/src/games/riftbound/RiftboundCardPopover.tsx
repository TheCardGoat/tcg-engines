import { m } from "../../i18n/messages";
import { Popover } from "@mantine/core";
import { CARD_PRESENTATION_LAYERS } from "@tcg/simulator-ui";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { useEffect, useState, type ReactElement } from "react";
import { RiftboundCardFace } from "./RiftboundCardFace";

/** Read-only preview: card actions and drag input stay on the original target. */
export function RiftboundCardPopover({
  entity,
  active,
  children,
}: {
  entity: SimulatorEntity;
  active: boolean;
  children: ReactElement;
}) {
  const [ready, setReady] = useState(false);
  const visible = active && entity.face === "public";
  useEffect(() => {
    setReady(false);
    if (!visible) return;
    const timer = setTimeout(() => setReady(true), 250);
    return () => clearTimeout(timer);
  }, [visible, entity.id]);
  return (
    <Popover
      opened={visible && ready}
      position="top"
      offset={16}
      withinPortal
      trapFocus={false}
      returnFocus={false}
      transitionProps={{ duration: 0 }}
      zIndex={CARD_PRESENTATION_LAYERS.focus}
      width="min(300px, 68dvh, calc(100vw - 24px))"
      middlewares={{ flip: true, shift: { padding: 12 } }}
    >
      <Popover.Target>{children}</Popover.Target>
      {entity.face === "public" && (
        <Popover.Dropdown
          role="tooltip"
          aria-label={m.title_preview({ title: entity.title })}
          style={{ padding: 0, pointerEvents: "none", borderRadius: 8, overflow: "hidden" }}
        >
          <RiftboundCardFace fill entity={entity} as="div" fullImageChrome="edge-to-edge" />
        </Popover.Dropdown>
      )}
    </Popover>
  );
}
